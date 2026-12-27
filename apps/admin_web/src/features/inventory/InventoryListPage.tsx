import type { InventoryItem } from '@/types/inventory';
import { useState, useMemo, useRef, useEffect, useDeferredValue, useCallback, lazy, Suspense } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { fetchInventoryBrands, fetchInventoryCompetitorPrices, fetchWishlistCompetitorPrices, type WishlistCompetitorItem } from '../../lib/api/domains/inventoryTableMetadata';
import { inventoryBrandCoverage, inventoryBrandOptions, matchesInventoryBrand } from './inventoryBrandFilter';
import { useAuth } from '../../lib/AuthContext';
import { ADMIN_ROUTE_PATHS } from '../../app/routePaths';
import { EmptyState, ErrorState } from '../../components/PageState';
import { History, Package, AlertTriangle, TrendingDown, Wallet, Plus, ShoppingCart, Upload } from 'lucide-react';
import { useNotify } from '../../components/NotificationContext';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isBelowCostItem } from '../dashboard/pricingSignals';
import { parseInventoryListFilter, type InventoryListFilter } from './inventoryFilterParams';
import { useDebounce } from '@/hooks';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge, Button, Card } from '@/components/ui';
import { CategoryThumbnailGrid } from '../products/CategoryThumbnailGrid';
import { SkeletonBlock } from '../../components/Skeleton';
import { AnimatedMetric } from '../../components/data-display/AnimatedMetric';
import { InventoryListTable } from '../../components/inventory/InventoryListTable';
import { BulkEditBar } from '../../components/inventory/BulkEditBar';
import { useInventoryBulkActions, useInventoryKeyboardShortcuts, useInventoryEditing } from '@/hooks';
import { AnalyticsWidgets } from '../../components/inventory/AnalyticsWidgets';
import { InventoryFilterToolbar } from '../../components/inventory/InventoryFilterToolbar';
import { WishlistInventoryTable } from '../../components/inventory/WishlistInventoryTable';
import { WishlistProductEditor, type WishlistDraftUpdates } from '../../components/inventory/WishlistProductEditor';
import {
  findInventoryItemByScan,
  getInventoryStats,
  matchesInventoryStockFilter,
  sortInventoryItems,
  type InventorySort,
  type InventoryStockFilter,
} from './inventoryListState';

// Lazy-loaded modals and drawers to minimize initial bundle size and optimize FCP/LCP
const ProductDetailDrawer = lazy(() => import('../products/ProductDetailDrawer').then(m => ({ default: m.ProductDetailDrawer })));
const ProductUpdateDrawer = lazy(() => import('./ProductUpdateDrawer').then(m => ({ default: m.ProductUpdateDrawer })));
const ProductAddModal = lazy(() => import('./AddProductModal').then(m => ({ default: m.ProductAddModal })));
const BulkPriceModal = lazy(() => import('../../components/inventory/BulkPriceModal').then(m => ({ default: m.BulkPriceModal })));
const BulkStockModal = lazy(() => import('../../components/inventory/BulkStockModal').then(m => ({ default: m.BulkStockModal })));
const BarcodeScannerModal = lazy(() => import('../../components/inventory/BarcodeScannerModal').then(m => ({ default: m.BarcodeScannerModal })));

export function InventoryListPage() {
  const inventoryRegionRef = useRef<HTMLDivElement>(null);
  const { storeId, tenantId, user } = useAuth();
  const { notify } = useNotify();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const listFilter = useMemo(() => parseInventoryListFilter(searchParams), [searchParams]);
  const belowCostOnly = listFilter === 'below-cost';
  const isWishlistMode = listFilter === 'wishlist';
  const withCompetitorPriceOnly = listFilter === 'with-competitor-price';
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 300);
  const [editingProduct, setEditingProduct] = useState<InventoryItem | null>(null);
  const [editingWishlistItem, setEditingWishlistItem] = useState<InventoryItem | null>(null);
  const [viewingProductId, setViewingProductId] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const brandScope = `${tenantId}:${storeId}`;
  const [brandSelection, setBrandSelection] = useState<{ scope: string; value: string | null; label: string | null }>({ scope: brandScope, value: null, label: null });
  const selectedBrand = !isWishlistMode && brandSelection.scope === brandScope ? brandSelection.value : null;
  const selectedBrandLabel = !isWishlistMode && brandSelection.scope === brandScope ? brandSelection.label : null;
  const [highlightedProductId, setHighlightedProductId] = useState<string | null>(null);
  
  // Advanced Sorting
  const [sortBy, setSortBy] = useState<InventorySort>('name-asc');

  // Collapsible widgets state - default collapsed to defer secondary queries and save LCP/network payload
  const [showWidgets, setShowWidgets] = useState(() => {
    const saved = localStorage.getItem('inventory-widgets-visible');
    return saved !== null ? saved === 'true' : false;
  });

  const toggleWidgets = () => {
    const newValue = !showWidgets;
    setShowWidgets(newValue);
    localStorage.setItem('inventory-widgets-visible', String(newValue));
  };

  // View mode state: explicit user preference persisted in localStorage
  const [userViewMode, setUserViewMode] = useState<'card' | 'table' | null>(() => {
    const saved = localStorage.getItem('inventory-view-mode');
    if (saved === 'card' || saved === 'table') return saved;
    return null;
  });

  const handleViewChange = useCallback((newView: 'card' | 'table') => {
    setUserViewMode(newView);
    localStorage.setItem('inventory-view-mode', newView);
  }, []);

  const [stockFilter, setStockFilter] = useState<InventoryStockFilter>('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');

  // Deferred search to avoid blocking render thread
  const deferredSearch = useDeferredValue(debouncedSearch);

  const hasActiveFilters = deferredSearch.trim() !== '' || selectedCategoryId !== null || selectedBrand !== null || stockFilter !== 'all' || minPrice !== '' || maxPrice !== '' || listFilter !== 'all';

  const clearBelowCostFilter = () => {
    if (!searchParams.has('filter')) return;
    const next = new URLSearchParams(searchParams);
    next.delete('filter');
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchTerm('');
    setSelectedCategoryId(null);
    setBrandSelection({ scope: brandScope, value: null, label: null });
    setStockFilter('all');
    setMinPrice('');
    setMaxPrice('');
    clearBelowCostFilter();
  };
  
  // Modal Open States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBulkPriceModalOpen, setIsBulkPriceModalOpen] = useState(false);
  const [isBulkStockModalOpen, setIsBulkStockModalOpen] = useState(false);
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);

  const { data: inventory, isLoading, error, refetch } = useQuery({
    queryKey: ['inventory', storeId],
    // Use listForPricing which paginates through get_inventory_list_v2 with total_count
    // verification to avoid the 1000-row cap that silently truncates coverage.
    queryFn: () => api.inventory.listForPricing(storeId!),
    enabled: !!storeId,
  });

  // The same tenant-scoped, cursor-qualified query used by the table; no per-item requests.
  const brandsQueryEnabled = !!tenantId && !!storeId && !isWishlistMode && !!inventory?.length;
  const inventoryBrands = useQuery({
    queryKey: ['products', 'inventory-brands', tenantId],
    queryFn: () => fetchInventoryBrands(tenantId!),
    enabled: brandsQueryEnabled,
  });
  const brandCoverage = inventoryBrandCoverage(inventory, inventoryBrands.data);
  const brandState =
    isLoading || (!brandCoverage && (inventoryBrands.isFetching || (brandsQueryEnabled && inventoryBrands.isPending)))
      ? 'loading'
      : inventory?.length === 0
        ? 'ready'
        : inventoryBrands.isError || !brandCoverage
          ? 'error'
          : 'ready';
  const brandOptions = useMemo(() => brandCoverage && inventoryBrands.data ? inventoryBrandOptions(inventory ?? [], inventoryBrands.data) : [], [brandCoverage, inventory, inventoryBrands.data]);
  const brandFilterUnavailable = selectedBrand !== null && brandState !== 'ready';

  const { data: wishlist, isLoading: wishlistLoading, error: wishlistError, refetch: refetchWishlist } = useQuery({
    queryKey: ['inventory-wishlist', tenantId, storeId],
    queryFn: () => api.inventory.listWishlist(tenantId!, storeId!),
    enabled: !!tenantId && !!storeId && isWishlistMode,
  });
  const wishlistMatchItems = useMemo<WishlistCompetitorItem[]>(
    () => wishlist?.map((item) => ({
      id: item.id,
      name: item.name,
      brand: item.brand ?? null,
      barcode: item.barcode ?? null,
    })) ?? [],
    [wishlist],
  );
  const wishlistCompetitorPrices = useQuery({
    queryKey: ['competitorPrices', 'wishlist-effective', tenantId, storeId, wishlistMatchItems],
    queryFn: () => fetchWishlistCompetitorPrices(storeId!, wishlistMatchItems),
    enabled: isWishlistMode && !!tenantId && !!storeId && wishlistMatchItems.length > 0,
    staleTime: 5 * 60_000,
  });
  const wishlistCompetitorState: 'loading' | 'error' | 'ready' =
    wishlistCompetitorPrices.isError ? 'error'
      : wishlistCompetitorPrices.isLoading ? 'loading'
        : 'ready';

  // Shared cache key with InventoryListTable so the filter and table use one fetch.
  const inventoryCompetitorPrices = useQuery({
    queryKey: ['competitorPrices', 'inventory-effective', storeId],
    queryFn: () => fetchInventoryCompetitorPrices(storeId!),
    enabled: withCompetitorPriceOnly && !!storeId && !!inventory?.length,
    staleTime: 5 * 60_000,
  });
  const competitorFilterLoading =
    withCompetitorPriceOnly && !!inventory?.length && inventoryCompetitorPrices.isPending;
  const competitorFilterError = withCompetitorPriceOnly && inventoryCompetitorPrices.isError;

  const saveWishlistMutation = useMutation({
    mutationFn: ({ itemId, updates }: { itemId: string; updates: WishlistDraftUpdates }) => {
      if (user?.role !== 'admin' || !tenantId) throw new Error('Admin access required');
      return api.inventory.updateWishlistDraft(tenantId, itemId, updates);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['inventory-wishlist', tenantId, storeId] });
      setEditingWishlistItem(null);
      notify('Wishlist draft updated; it remains inactive.', 'success');
    },
    onError: (error: Error) => notify(error.message || 'Wishlist edit failed.', 'error'),
  });

  const activateWishlistMutation = useMutation({
    mutationFn: (item: InventoryItem) => {
      if (user?.role !== 'admin' || !tenantId) throw new Error('Admin access required');
      return api.inventory.activateWishlistDraft(tenantId, item.id);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['inventory-wishlist', tenantId, storeId] }),
        queryClient.invalidateQueries({ queryKey: ['inventory', storeId] }),
        queryClient.invalidateQueries({ queryKey: ['products'] }),
      ]);
      notify('Wishlist product activated. Stock was not changed.', 'success');
    },
    onError: (error: Error) => notify(error.message || 'Wishlist activation failed.', 'error'),
  });

  const handleActivateWishlist = (item: InventoryItem) => {
    if (user?.role !== 'admin') return;
    if (!window.confirm(`Activate "${item.name}" (${item.sku})? This makes the product eligible for the PUBLIC storefront immediately. Stock remains at ${item.current_qty}. Continue?`)) {
      return;
    }
    activateWishlistMutation.mutate(item);
  };

  const {
    selectedIds,
    setSelectedIds,
    bulkStockMutation,
    bulkPriceMutation,
    handleExportSelected,
    toggleSelectAll,
    toggleSelect,
  } = useInventoryBulkActions(storeId!, tenantId, inventory);

  const changeCategory = (value: string | null) => { setSelectedCategoryId(value); setSelectedIds(new Set()); };
  const changeBrand = (value: string | null) => {
    const label = value === null ? null : brandOptions.find(option => option.value === value)?.label ?? value;
    setBrandSelection({ scope: brandScope, value, label });
    setSelectedIds(new Set());
  };

  const handleListFilterChange = (nextFilter: InventoryListFilter) => {
    setSearchTerm('');
    setSelectedIds(new Set());
    setSelectedCategoryId(null);
    setBrandSelection({ scope: brandScope, value: null, label: null });
    setStockFilter('all');
    setMinPrice('');
    setMaxPrice('');
    const next = new URLSearchParams(searchParams);
    if (nextFilter === 'all') next.delete('filter');
    else next.set('filter', nextFilter);
    setSearchParams(next);
  };

  // Stable callbacks — prevent memoized card re-renders on every parent render
  const handleViewProduct = useCallback((item: InventoryItem) => setViewingProductId(item.id), []);
  const handleEditProduct = useCallback((item: InventoryItem) => setEditingProduct(item), []);

  // Inline save handler from hook
  const { handleInlineSave } = useInventoryEditing(storeId);

  const handleDeleteProduct = async (item: InventoryItem) => {
    if (!window.confirm(`Are you sure you want to delete ${item.name}?`)) return;
    try {
      await api.inventory.deleteProduct(storeId, item.id);
      refetch();
    } catch (err) {
      console.error('Failed to delete product', err);
      alert('Failed to delete product');
    }
  };

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.categories.list(),
  });

  const enrichedCategories = useMemo(() => {
    return categories?.map((c: any) => ({
      id: c.id,
      name: c.name || c.category || '',
      parent_id: c.parent_id || null,
      itemCount: inventory?.filter((p: InventoryItem) => p.category_id === c.id).length ?? 0,
      imageUrl: c.image_url || undefined,
      color: c.color || undefined,
      icon: c.icon || undefined,
    })) ?? [];
  }, [categories, inventory]);

  // Derived view mode: explicit user preference if saved, otherwise default to 'table' for categories with >20 items, 'card' otherwise
  const viewMode: 'card' | 'table' = useMemo(() => {
    if (isWishlistMode) return 'table';
    if (userViewMode !== null) return userViewMode;
    const count = selectedCategoryId
      ? (inventory?.filter(
          (p: InventoryItem) =>
            p.category_id === selectedCategoryId ||
            categories?.some((c: any) => c.id === p.category_id && c.parent_id === selectedCategoryId)
        ).length ?? 0)
      : (inventory?.length ?? 0);
    return count > 20 ? 'table' : 'card';
  }, [userViewMode, selectedCategoryId, inventory, categories, isWishlistMode]);

  const filteredItems = useMemo(() => {
    if (brandFilterUnavailable) return [];
    const sourceItems = isWishlistMode ? wishlist : inventory;
    const filtered = sourceItems?.filter((p: InventoryItem) => {
      const matchesSearch =
        p.name.toLowerCase().includes(deferredSearch.toLowerCase()) ||
        p.sku?.toLowerCase().includes(deferredSearch.toLowerCase());
      const matchesCategory = selectedCategoryId
        ? (p.category_id === selectedCategoryId ||
           categories?.some((c: any) => c.id === p.category_id && c.parent_id === selectedCategoryId))
        : true;

      // Stock status filter
      const matchesStock = matchesInventoryStockFilter(p, stockFilter);

      // Price range filter
      const min = minPrice !== '' ? parseFloat(minPrice) : NaN;
      const max = maxPrice !== '' ? parseFloat(maxPrice) : NaN;
      const price = p.price || 0;
      let matchesPrice = true;
      if (!isNaN(min)) {
        matchesPrice = matchesPrice && price >= min;
      }
      if (!isNaN(max)) {
        matchesPrice = matchesPrice && price <= max;
      }

      const matchesBelowCost = !belowCostOnly || isBelowCostItem(p);
      const matchesCompetitorPrice = !withCompetitorPriceOnly || inventoryCompetitorPrices.data?.has(p.id) === true;

      return matchesSearch && matchesCategory && matchesInventoryBrand(p.id, selectedBrand, inventoryBrands.data) && matchesStock && matchesPrice && matchesBelowCost && matchesCompetitorPrice;
    }) ?? [];

    return sortInventoryItems(filtered, sortBy);
  }, [inventory, wishlist, isWishlistMode, categories, deferredSearch, selectedCategoryId, sortBy, stockFilter, minPrice, maxPrice, belowCostOnly, withCompetitorPriceOnly, inventoryCompetitorPrices.data, selectedBrand, inventoryBrands.data, brandFilterUnavailable]);

  useInventoryKeyboardShortcuts({
    regionRef: inventoryRegionRef,
    disabled: Boolean(
      isWishlistMode
      || isAddModalOpen
      || editingProduct
      || viewingProductId
      || isBulkPriceModalOpen
      || isBulkStockModalOpen
      || isBarcodeModalOpen
    ),
    isListView: viewMode === 'table',
    setIsListView: (val) => handleViewChange(val ? 'table' : 'card'),
    setIsBulkEditMode: (val) => {
      const next = typeof val === 'function' ? val(selectedIds.size > 0) : val;
      if (!next) setSelectedIds(new Set());
      else if (filteredItems.length > 0) toggleSelectAll(filteredItems.map((i) => i.id), true);
    },
    onAddProduct: () => setIsAddModalOpen(true),
    onExport: handleExportSelected,
    onScan: () => setIsBarcodeModalOpen(true),
  });

  const stats = useMemo(() => getInventoryStats(inventory ?? []), [inventory]);

  // Analytics queries - deferred when widgets are collapsed
  const { data: topSellingItems, isLoading: topSellingLoading } = useQuery({
    queryKey: ['inventory-analytics-top-selling', storeId],
    queryFn: () => api.inventory.getTopSellingItems(storeId!, 30, 5),
    enabled: !!storeId && showWidgets,
  });

  const { data: slowMovingItems, isLoading: slowMovingLoading } = useQuery({
    queryKey: ['inventory-analytics-slow-moving', storeId],
    queryFn: () => api.inventory.getSlowMovingItems(storeId!, 30, 5),
    enabled: !!storeId && showWidgets,
  });

  const { data: dailyTrend, isLoading: dailyTrendLoading } = useQuery({
    queryKey: ['inventory-analytics-daily-trend', storeId],
    queryFn: () => api.inventory.getDailyMovementTrend(storeId!, 14),
    enabled: !!storeId && showWidgets,
  });

  const toolbarRef = useRef<HTMLDivElement>(null);
  const [toolbarHeight, setToolbarHeight] = useState(140);

  useEffect(() => {
    if (!toolbarRef.current) return;
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setToolbarHeight(entry.target.clientHeight);
      }
    });
    resizeObserver.observe(toolbarRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
      mainContent.classList.add('inventory-page-scroll');
    }
    return () => {
      if (mainContent) {
        mainContent.classList.remove('inventory-page-scroll');
      }
    };
  }, []);



  if (isWishlistMode && wishlistError) {
    return (
      <div className="inventory-container pt-6">
        <PageHeader
          title="Stock Inventory"
          subtitle="Monitor and adjust stock levels."
        />
        <Card className="mt-6">
          <ErrorState
            message="Failed to load wishlist drafts."
            onRetry={() => void refetchWishlist()}
          />
        </Card>
      </div>
    );
  }

  if (error && !isWishlistMode) {
    return (
      <div className="inventory-container pt-6">
        <PageHeader
          title="Stock Inventory"
          subtitle="Monitor and adjust stock levels."
        />
        <Card className="mt-6">
          <ErrorState
            message="Failed to load inventory."
            onRetry={() => void refetch()}
          />
        </Card>
      </div>
    );
  }

  if (competitorFilterError && !isWishlistMode) {
    return (
      <div className="inventory-container pt-6">
        <PageHeader
          title="Stock Inventory"
          subtitle="Monitor and adjust stock levels."
        />
        <Card className="mt-6">
          <ErrorState
            message="Failed to load competitor prices."
            onRetry={() => void inventoryCompetitorPrices.refetch()}
          />
        </Card>
      </div>
    );
  }
    return (
      <div className="inventory-container pt-6">
        <PageHeader
          title="Stock Inventory"
          subtitle="Monitor and adjust stock levels."
        />
        <Card className="mt-6">
          <ErrorState
            message={isWishlistMode ? 'Failed to load wishlist drafts.' : competitorFilterError ? 'Failed to load competitor prices.' : 'Failed to load inventory.'}
            onRetry={() => { if (isWishlistMode) void refetchWishlist(); else if (competitorFilterError) void inventoryCompetitorPrices.refetch(); else void refetch(); }}
          />
        </Card>
      </div>
    );
  }

  return (
    <div ref={inventoryRegionRef} tabIndex={-1} className="inventory-container flex flex-col pt-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Inventory Catalog
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Monitor real-time stock levels, profit margins, and reorder alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isWishlistMode && (
            <Button onClick={() => setIsAddModalOpen(true)}>
              <Plus size={16} data-icon="inline-start" />
              Add Product
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link to={ADMIN_ROUTE_PATHS.stockHistory}>
              <History size={16} data-icon="inline-start" />
              Audit Log
            </Link>
          </Button>
          {!isWishlistMode && (user?.role === 'admin' || user?.role === 'manager') && (
            <Button variant="outline" asChild>
              <Link to={ADMIN_ROUTE_PATHS.purchase}>
                <ShoppingCart size={16} data-icon="inline-start" />
                Record Purchase
              </Link>
            </Button>
          )}
          {!isWishlistMode && (
            <Button variant="outline" asChild>
              <Link to={ADMIN_ROUTE_PATHS.importProducts}>
                <Upload size={16} data-icon="inline-start" />
                Import
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 mb-6">
        <Card padding="none" className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">Total SKUs</span>
            <Package size={16} />
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground mt-2">
            <AnimatedMetric value={stats.total} />
          </div>
        </Card>

        <Card padding="none" className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">Low Stock</span>
            <AlertTriangle size={16} className="text-amber-500" />
          </div>
          <div className="flex items-center justify-between mt-2">
            <div className="text-2xl font-bold tracking-tight text-foreground">
              <AnimatedMetric value={stats.lowStock} />
            </div>
            {stats.lowStock > 0 && (
              <Badge variant="outline" className="border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/10">
                Low
              </Badge>
            )}
          </div>
        </Card>

        <Card padding="none" className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">Stockouts</span>
            <TrendingDown size={16} className="text-destructive" />
          </div>
          <div className="flex items-center justify-between mt-2">
            <div className="text-2xl font-bold tracking-tight text-foreground">
              <AnimatedMetric value={stats.outOfStock} />
            </div>
            {stats.outOfStock > 0 && (
              <Badge variant="destructive">
                Out of Stock
              </Badge>
            )}
          </div>
        </Card>

        <Card padding="none" className="p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-medium uppercase tracking-wider">Valuation</span>
            <Wallet size={16} className="text-primary" />
          </div>
          <div className="text-2xl font-bold tracking-tight text-foreground mt-2">
            <AnimatedMetric value={stats.totalValue} format prefix="৳" />
          </div>
        </Card>
      </div>

      {/* Collapsible Analytics Widgets */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Movement Analytics
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleWidgets}
            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          >
            {showWidgets ? 'Hide Analytics' : 'Show Analytics'}
            {showWidgets ? <ChevronUp size={14} className="ml-1" /> : <ChevronDown size={14} className="ml-1" />}
          </Button>
        </div>
        {showWidgets && (
          <div className="mb-4">
            <AnalyticsWidgets
              topSellingItems={topSellingItems}
              slowMovingItems={slowMovingItems}
              dailyTrend={dailyTrend}
              topSellingLoading={topSellingLoading}
              slowMovingLoading={slowMovingLoading}
              dailyTrendLoading={dailyTrendLoading}
            />
          </div>
        )}
      </div>

      <h2 className="sr-only">Product Inventory Catalog</h2>

      {belowCostOnly && (
        <div
          className="mb-4 flex flex-col gap-2 rounded-xl border border-warm-danger/30 bg-warm-danger/5 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
          role="status"
        >
          <p className="min-w-0 break-words text-warm-fg">{t('inventory.belowCostBanner')}</p>
          <button
            type="button"
            onClick={clearBelowCostFilter}
            className="inline-flex min-h-11 items-center justify-center self-start rounded-lg border border-warm-border bg-warm-surface px-3 text-xs font-bold text-warm-fg hover:bg-warm-bg focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:self-auto"
          >
            {t('inventory.clearBelowCost')}
          </button>
        </div>
      )}

      {/* Sticky Single Toolbar */}
      <div
        ref={toolbarRef}
        className="sticky -mx-6 px-6 py-3 top-0 z-40"
        style={{ backgroundColor: 'var(--color-background-default)' }}
      >
        <div className="flex flex-col gap-3 max-w-full">
          {!isWishlistMode && (!categories ? (
            <div className="h-24 animate-pulse bg-background-subtle rounded-lg" />
          ) : (
            <CategoryThumbnailGrid
              categories={enrichedCategories}
              selectedId={selectedCategoryId}
              onSelect={changeCategory}
            />
          ))}

          <InventoryFilterToolbar
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            listFilter={listFilter}
            onListFilterChange={handleListFilterChange}
            sortBy={sortBy}
            onSortChange={(sort: string) => setSortBy(sort as 'name-asc' | 'name-desc' | 'stock-asc' | 'stock-desc' | 'margin-asc' | 'margin-desc' | 'value-asc' | 'value-desc')}
            onOpenBarcode={() => setIsBarcodeModalOpen(true)}
            view={viewMode}
            onViewChange={isWishlistMode ? undefined : handleViewChange}
            categoryOptions={enrichedCategories.map(c => ({ value: c.id, label: c.name }))}
            categoryValue={selectedCategoryId} onCategoryChange={changeCategory}
            brandOptions={brandOptions} brandValue={selectedBrand} brandLabel={selectedBrandLabel} onBrandChange={changeBrand}
            brandState={brandState} onRetryBrands={() => { void inventoryBrands.refetch(); }}
          />
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 min-h-0">
        {(isWishlistMode ? wishlistLoading : isLoading) || competitorFilterLoading ? (
          <div className="p-4 space-y-4 bg-surface border border-border-default rounded-xl">
            {Array(5).fill(0).map((_, i) => (
              <div key={i} className="flex gap-4 items-center">
                <SkeletonBlock className="w-[28%] h-6" />
                <SkeletonBlock className="w-[18%] h-6" />
                <SkeletonBlock className="w-[12%] h-6" />
                <SkeletonBlock className="w-[12%] h-6" />
                <SkeletonBlock className="w-[12%] h-6" />
                <SkeletonBlock className="w-[18%] h-6 ml-auto" />
              </div>
            ))}
          </div>
        ) : brandFilterUnavailable ? (
          <Card className="p-6"><p role="status" className="text-sm text-muted-foreground">{brandState === 'loading' ? 'Rechecking brand coverage…' : 'Brand coverage is unavailable. Retry brands or clear the brand filter.'}</p></Card>
        ) : filteredItems.length === 0 ? (
          <Card className="p-8">
            <EmptyState
              icon={<Package size={48} />}
              title={hasActiveFilters ? 'No matching products' : 'No inventory items yet'}
              description={hasActiveFilters
                ? 'Try changing or clearing your search and filters.'
                : 'Add a product to start tracking stock levels.'}
              action={
                <button
                  type="button"
                  className="button-primary"
                  onClick={hasActiveFilters ? clearFilters : () => setIsAddModalOpen(true)}
                >
                  {hasActiveFilters ? 'Clear filters' : 'Add new product'}
                </button>
              }
            />
          </Card>
        ) : isWishlistMode ? (
          <WishlistInventoryTable
            items={filteredItems}
            totalCount={wishlist?.length ?? 0}
            canManage={user?.role === 'admin'}
            pendingId={activateWishlistMutation.isPending ? activateWishlistMutation.variables?.id : null}
            competitorPrices={wishlistCompetitorPrices.data}
            competitorState={wishlistCompetitorState}
            onEdit={(item) => {
              if (user?.role === 'admin') setEditingWishlistItem(item);
            }}
            onActivate={handleActivateWishlist}
          />
        ) : (
          <InventoryListTable
            items={filteredItems}
            storeId={storeId}
            tenantId={tenantId}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onSelectAll={toggleSelectAll}
            onUpdateStock={handleViewProduct}
            onViewHistory={handleViewProduct}
            onEditProduct={handleEditProduct}
            onDelete={handleDeleteProduct}
            onInlineSave={handleInlineSave}
            view={viewMode}
            scrollElement={(document.querySelector('.main-content') as HTMLDivElement) || null}
            toolbarHeight={toolbarHeight}
          />
        )}
      </div>

      {isWishlistMode && editingWishlistItem && user?.role === 'admin' && (
        <WishlistProductEditor
          item={editingWishlistItem}
          categories={categories?.map((category: { id: string; name?: string; category?: string }) => ({
            id: category.id,
            name: category.name || category.category || 'Unnamed category',
          })) ?? []}
          pending={saveWishlistMutation.isPending}
          onCancel={() => setEditingWishlistItem(null)}
          onSave={(updates) => saveWishlistMutation.mutate({ itemId: editingWishlistItem.id, updates })}
        />
      )}

      <Suspense fallback={null}>
        {isAddModalOpen && (
          <ProductAddModal
            isOpen={isAddModalOpen}
            categories={categories}
            onClose={() => setIsAddModalOpen(false)}
          />
        )}

        {editingProduct && (
          <ProductUpdateDrawer
            product={editingProduct as any}
            storeId={storeId}
            onClose={() => setEditingProduct(null)}
          />
        )}

        {viewingProductId && (
          <ProductDetailDrawer
            productId={viewingProductId}
            onClose={() => setViewingProductId(null)}
            onEdit={(p) => {
              setViewingProductId(null);
              const fullItem = inventory?.find(i => i.id === p.id);
              setEditingProduct(fullItem ? { ...p, ...fullItem } : (p as unknown as InventoryItem));
            }}
          />
        )}

        {isBulkPriceModalOpen && (
          <BulkPriceModal
            isOpen={isBulkPriceModalOpen}
            onClose={() => setIsBulkPriceModalOpen(false)}
            onSubmit={(data) => {
              bulkPriceMutation.mutate(data, { onSuccess: () => setIsBulkPriceModalOpen(false) });
            }}
            selectedCount={selectedIds.size}
          />
        )}

        {isBulkStockModalOpen && (
          <BulkStockModal
            isOpen={isBulkStockModalOpen}
            onClose={() => setIsBulkStockModalOpen(false)}
            onSubmit={(data) => {
              bulkStockMutation.mutate(data, { onSuccess: () => setIsBulkStockModalOpen(false) });
            }}
            selectedCount={selectedIds.size}
          />
        )}

        {isBarcodeModalOpen && (
          <BarcodeScannerModal
            isOpen={isBarcodeModalOpen}
            onClose={() => setIsBarcodeModalOpen(false)}
            onScan={(barcode) => {
              const found = findInventoryItemByScan(inventory ?? [], barcode);
              if (found) {
                setSearchTerm(barcode);
                setViewingProductId(found.id);
                setHighlightedProductId(found.id);
              } else {
                notify(`Product with barcode ${barcode} not found`, 'error');
              }
            }}
          />
        )}
      </Suspense>

      {!isWishlistMode && selectedIds.size > 0 && (
        <BulkEditBar
          selectedCount={selectedIds.size}
          onClear={() => setSelectedIds(new Set())}
          onUpdatePrices={() => setIsBulkPriceModalOpen(true)}
          onUpdateStock={() => setIsBulkStockModalOpen(true)}
          onExport={handleExportSelected}
        />
      )}

    </div>
  );
}

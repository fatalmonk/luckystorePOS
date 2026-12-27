import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.unmock('@tanstack/react-query');
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { InventoryListPage } from './InventoryListPage';

const mockState = vi.hoisted(() => ({
  items: [
    { id: 'p1', name: 'Fresh Rice', sku: 'FR-1', category_id: 'c1', current_qty: 10, price: 100, cost: 80, reorder_status: 'OK' },
    { id: 'p2', name: 'Fresh Milk', sku: 'FM-1', category_id: 'c2', current_qty: 10, price: 90, cost: 70, reorder_status: 'OK' },
    { id: 'p3', name: 'Aarong Milk', sku: 'AM-1', category_id: 'c2', current_qty: 10, price: 95, cost: 75, reorder_status: 'OK' },
  ],
  categories: [
    { id: 'c1', name: 'Grocery', parent_id: null },
    { id: 'c2', name: 'Dairy', parent_id: null },
  ],
  fetchInventoryBrands: vi.fn(),
  fetchInventoryCompetitorPrices: vi.fn(() => Promise.resolve(new Map())),
  brandsPaused: false,
  listWishlist: vi.fn(() => Promise.resolve([] as unknown[])),
  fetchWishlistCompetitorPrices: vi.fn(() => Promise.resolve(new Map())),
  wishlistTableProps: null as null | { items?: { id: string }[]; competitorPrices?: unknown; competitorState?: string },
}));

vi.mock('../../lib/AuthContext', () => ({
  useAuth: () => ({ storeId: 'store-1', tenantId: 'tenant-1', user: { id: 'u1', role: 'admin' } }),
}));
vi.mock('../../components/NotificationContext', () => ({
  useNotify: () => ({ notify: vi.fn() }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('../../lib/api', () => ({
  api: {
    inventory: {
      listForPricing: vi.fn(() => Promise.resolve(mockState.items)),
      listWishlist: (...args: unknown[]) => mockState.listWishlist(...args),
      updateWishlistDraft: vi.fn(),
      activateWishlistDraft: vi.fn(),
    },
    categories: {
      list: vi.fn(() => Promise.resolve(mockState.categories)),
    },
  },
}));
vi.mock('../../lib/api/domains/inventoryTableMetadata', () => ({
  fetchInventoryBrands: (...args: unknown[]) => mockState.fetchInventoryBrands(...args),
  fetchInventoryCompetitorPrices: (...args: unknown[]) => mockState.fetchInventoryCompetitorPrices(...args),
  fetchWishlistCompetitorPrices: (...args: unknown[]) => mockState.fetchWishlistCompetitorPrices(...args),
}));
vi.mock('@/hooks', () => ({
  useDebounce: <T,>(value: T) => value,
  useInventoryBulkActions: () => ({
    selectedIds: new Set<string>(),
    setSelectedIds: vi.fn(),
    isBulkUpdating: false,
    handleBulkUpdatePrice: vi.fn(),
    handleBulkUpdateStock: vi.fn(),
    handleBulkDelete: vi.fn(),
    toggleSelect: vi.fn(),
  }),
  useInventoryKeyboardShortcuts: vi.fn(),
  useInventoryEditing: () => ({ handleInlineSave: vi.fn() }),
}));
vi.mock('../../components/inventory/AnalyticsWidgets', () => ({ AnalyticsWidgets: () => null }));
vi.mock('../products/CategoryThumbnailGrid', () => ({ CategoryThumbnailGrid: () => null }));
vi.mock('../../components/inventory/BulkEditBar', () => ({ BulkEditBar: () => null }));
vi.mock('../../components/inventory/WishlistInventoryTable', () => ({
  WishlistInventoryTable: (props: {
    items?: { id: string }[];
    competitorPrices?: unknown;
    competitorState?: string;
  }) => {
    mockState.wishlistTableProps = props;
    return null;
  },
}));
vi.mock('../../components/inventory/WishlistProductEditor', () => ({ WishlistProductEditor: () => null }));
vi.mock('../../components/inventory/InventoryListTable', () => ({
  InventoryListTable: ({ items }: { items: { id: string; name: string }[] }) => (
    <ul data-testid="rendered-items">
      {items.map((item) => (
        <li key={item.id}>{item.name}</li>
      ))}
    </ul>
  ),
}));

function renderPage(queryClient: QueryClient, initialEntries: string[] = ['/']) {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <InventoryListPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('InventoryListPage brand & category filter integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.wishlistTableProps = null;
    mockState.listWishlist.mockReset();
    mockState.listWishlist.mockResolvedValue([]);
    mockState.fetchWishlistCompetitorPrices.mockReset();
    mockState.fetchWishlistCompetitorPrices.mockResolvedValue(new Map());
    mockState.fetchInventoryCompetitorPrices.mockReset();
    mockState.fetchInventoryCompetitorPrices.mockResolvedValue(new Map());
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  it('passes verified linked competitor prices to the Wishlist table', async () => {
    const draft = {
      id: 'draft-1', name: 'Draft 1', sku: 'WL-261221-1', current_qty: 0,
      reorder_status: 'OUT', is_active: false, mrp: 150,
    };
    mockState.listWishlist.mockResolvedValue([draft]);
    const competitorPrices = new Map([['draft-1', {
      item_id: 'draft-1', competitor_key: 'shwapno', competitor_name: 'Shwapno',
      competitor_price: 120, observed_at: '2026-12-25T00:00:00Z', status: 'fresh',
    }]]);
    mockState.fetchWishlistCompetitorPrices.mockResolvedValue(competitorPrices);
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(queryClient, ['/inventory?filter=wishlist']);

    await waitFor(() => {
      expect(mockState.wishlistTableProps?.items).toHaveLength(1);
      expect(mockState.wishlistTableProps?.competitorState).toBe('ready');
    });
    expect(mockState.listWishlist).toHaveBeenCalledWith('tenant-1', 'store-1');
    expect(mockState.fetchWishlistCompetitorPrices).toHaveBeenCalledWith('store-1', [{
      id: 'draft-1', name: 'Draft 1', brand: null, barcode: null,
    }]);
    expect(mockState.wishlistTableProps?.competitorPrices).toBe(competitorPrices);
  });

  it('combines category and brand filters using the shared tenant brand query key', async () => {
    mockState.fetchInventoryBrands.mockResolvedValue(
      new Map([
        ['p1', 'Fresh'],
        ['p2', 'Fresh'],
        ['p3', 'Aarong'],
      ]),
    );
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(queryClient);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Brand: All brands' })).toBeEnabled();
    });
    expect(queryClient.getQueryData(['products', 'inventory-brands', 'tenant-1'])).toBeInstanceOf(Map);
    expect(screen.getByText('Fresh Rice')).toBeInTheDocument();
    expect(screen.getByText('Fresh Milk')).toBeInTheDocument();
    expect(screen.getByText('Aarong Milk')).toBeInTheDocument();

    // Filter by Brand: Fresh
    fireEvent.click(screen.getByRole('button', { name: 'Brand: All brands' }));
    fireEvent.click(screen.getByRole('option', { name: 'Fresh' }));
    expect(screen.getByText('Fresh Rice')).toBeInTheDocument();
    expect(screen.getByText('Fresh Milk')).toBeInTheDocument();
    expect(screen.queryByText('Aarong Milk')).toBeNull();

    // Combine with Category: Dairy
    fireEvent.click(screen.getByRole('button', { name: 'Category: All categories' }));
    fireEvent.click(screen.getByRole('option', { name: 'Dairy' }));
    expect(screen.queryByText('Fresh Rice')).toBeNull();
    expect(screen.getByText('Fresh Milk')).toBeInTheDocument();
    expect(screen.queryByText('Aarong Milk')).toBeNull();
  });

  it('treats an enabled pending brand query as loading even when not actively fetching', async () => {
    // Simulate a paused/deferred brand fetch where status is pending and isFetching is false
    mockState.fetchInventoryBrands.mockImplementation(() => new Promise(() => {}));
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, networkMode: 'online' } },
    });
    // Pre-populate inventory so brands query becomes enabled immediately, while brands stays pending
    queryClient.setQueryData(['inventory', 'store-1'], mockState.items);
    const wasOnline = onlineManager.isOnline();
    onlineManager.setOnline(false);
    try {
      renderPage(queryClient);
      await waitFor(() => {
        expect(screen.getByText('Loading brands…')).toBeInTheDocument();
      });
      const brandQuery = queryClient.getQueryState(['products', 'inventory-brands', 'tenant-1']);
      expect(brandQuery?.status).toBe('pending');
      expect(brandQuery?.fetchStatus).toBe('paused');
      expect(screen.queryByText('Brands unavailable')).toBeNull();
    } finally {
      onlineManager.setOnline(wasOnline);
    }
  });

  it('preserves selected brand label on coverage error and supports Retry and Clear brand', async () => {
    mockState.fetchInventoryBrands
      .mockResolvedValueOnce(
        new Map([
          ['p1', 'Fresh'],
          ['p2', 'Fresh'],
          ['p3', 'Aarong'],
        ]),
      )
      .mockResolvedValueOnce(new Map([['p1', 'Fresh']])); // incomplete coverage on refetch

    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(queryClient);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Brand: All brands' })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Brand: All brands' }));
    fireEvent.click(screen.getByRole('option', { name: 'Fresh' }));
    expect(screen.getByRole('button', { name: 'Brand: Fresh' })).toBeInTheDocument();

    // Invalidate to trigger incomplete coverage error while Fresh is selected
    await queryClient.invalidateQueries({ queryKey: ['products', 'inventory-brands', 'tenant-1'] });

    await waitFor(() => {
      expect(screen.getByText('Brands unavailable')).toBeInTheDocument();
    });
    // Preserves "Fresh" instead of falling back to raw lowercased "fresh"
    expect(screen.getByRole('button', { name: 'Brand: Fresh' })).toBeDisabled();
    expect(screen.getByText(/Brand coverage is unavailable/)).toBeInTheDocument();

    // Clear brand restores full catalog
    fireEvent.click(screen.getByRole('button', { name: 'Clear brand' }));
    await waitFor(() => {
      expect(screen.getByText('Fresh Rice')).toBeInTheDocument();
      expect(screen.getByText('Aarong Milk')).toBeInTheDocument();
    });
  });

  it('filters active inventory to items with a verified competitor price', async () => {
    mockState.fetchInventoryCompetitorPrices.mockResolvedValue(
      new Map([['p2', {
        item_id: 'p2', competitor_key: 'shwapno', competitor_name: 'Shwapno',
        competitor_price: 85, observed_at: '2026-12-27T00:00:00Z', status: 'fresh',
      }]]),
    );
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(queryClient);

    await waitFor(() => {
      expect(screen.getByText('Fresh Rice')).toBeInTheDocument();
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Inventory filter' }), {
      target: { value: 'with-competitor-price' },
    });

    await waitFor(() => {
      expect(screen.getByText('Fresh Milk')).toBeInTheDocument();
    });
    expect(screen.queryByText('Fresh Rice')).toBeNull();
    expect(screen.queryByText('Aarong Milk')).toBeNull();
    expect(mockState.fetchInventoryCompetitorPrices).toHaveBeenCalledWith('store-1');
  });

  it('shows an error with retry when competitor prices fail to load for the filter', async () => {
    mockState.fetchInventoryCompetitorPrices.mockRejectedValue(new Error('boom'));
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage(queryClient, ['/inventory?filter=with-competitor-price']);

    await waitFor(() => {
      expect(screen.getByText('Failed to load competitor prices.')).toBeInTheDocument();
    });
  });
});

import type { InventoryItem } from '../../types/inventory';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { InventoryCardFeed } from './InventoryCardFeed';
import { InventoryListTableRow } from './InventoryListTableRow';
import { useQuery } from '@tanstack/react-query';
import { fetchInventoryBrands, fetchInventoryCompetitorPrices } from '../../lib/api/domains/inventoryTableMetadata';
import { SmartPricingEditor } from './SmartPricingEditor';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

type ResizableColumn = 'product' | 'brand' | 'stock' | 'cost' | 'mrp' | 'price' | 'competitor' | 'margin' | 'lastPurchase';

const DEFAULT_COLUMN_WIDTHS: Record<ResizableColumn, number> = {
  product: 270,
  brand: 94,
  stock: 144,
  cost: 72,
  mrp: 72,
  price: 80,
  competitor: 124,
  margin: 80,
  lastPurchase: 112,
};

const MIN_COLUMN_WIDTHS: Record<ResizableColumn, number> = {
  product: 200,
  brand: 80,
  stock: 144,
  cost: 68,
  mrp: 68,
  price: 76,
  competitor: 116,
  margin: 76,
  lastPurchase: 106,
};

const CHECKBOX_WIDTH = 40;
const ACTION_WIDTH = 64;
const COLUMN_COUNT = 11;
const PRODUCT_AUTO_FIT_MAX = 360;
// New layout defaults; preserve prior saved layout under its original key.
const COLUMN_WIDTHS_STORAGE_KEY = 'inventory-table-column-widths-v3';
const PRODUCT_AUTO_FIT_STORAGE_KEY = 'inventory-table-product-auto-fit-v3';
const ROW_HEIGHTS_STORAGE_KEY = 'inventory-table-row-heights';

interface ResizableHeaderProps {
  column: ResizableColumn;
  label: string;
  width: number;
  align?: 'left' | 'center' | 'right';
  onResize: (column: ResizableColumn, width: number) => void;
  onReset: (column: ResizableColumn) => void;
}

function ResizableHeader({ column, label, width, align = 'left', onResize, onReset }: ResizableHeaderProps) {
  const startResize = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      onResize(column, Math.max(MIN_COLUMN_WIDTHS[column], startWidth + moveEvent.clientX - startX));
    };
    const stopResize = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResize);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResize, { once: true });
  };

  return (
    <th
      className={`sticky top-0 z-20 bg-muted px-2 py-2 ${column === 'competitor' ? 'text-[11px] leading-tight whitespace-normal' : 'whitespace-nowrap'} ${column === 'product' ? 'md:sticky md:left-[40px] md:z-30 md:bg-muted' : ''} ${align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left'}`}
      style={{ width, minWidth: width, maxWidth: width, transform: 'translateY(var(--inventory-header-offset, 0px))' }}
    >
      {label}
      <button
        type="button"
        aria-label={`Resize ${label} column`}
        title={`Drag to resize ${label} column. Double-click to reset.`}
        className="absolute right-0 top-0 h-full w-2 translate-x-1/2 cursor-col-resize touch-none group/resize focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary focus:ring-offset-2 z-10"
        onPointerDown={startResize}
        onDoubleClick={() => onReset(column)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          onResize(column, Math.max(MIN_COLUMN_WIDTHS[column], width + (event.key === 'ArrowRight' ? 8 : -8)));
        }}
      >
        <span className="absolute right-[3px] top-1/2 h-5 w-px -translate-y-1/2 bg-transparent group-hover/resize:bg-primary group-focus/resize:bg-primary" />
      </button>
    </th>
  );
}

export interface InventoryListTableProps {
  items: InventoryItem[];
  storeId?: string;
  tenantId?: string;
  onUpdateStock: (item: InventoryItem) => void;
  onViewHistory?: (item: InventoryItem) => void;
  onEditProduct?: (item: InventoryItem) => void;
  onDelete?: (item: InventoryItem) => void;
  onInlineSave?: (itemId: string, field: keyof InventoryItem, value: string | number) => Promise<void>;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
  onSelectAll?: (ids: string[], isAllSelected: boolean) => void;
  compact?: boolean;
  view?: 'card' | 'table';
  scrollElement?: HTMLDivElement | null;
  toolbarHeight?: number;
}

export function InventoryListTable({
  items,
  storeId,
  tenantId,
  onUpdateStock,
  onViewHistory,
  onEditProduct,
  onDelete,
  onInlineSave,
  selectedIds,
  onToggleSelect,
  onSelectAll,
  compact = false,
  view,
  scrollElement,
  toolbarHeight,
}: InventoryListTableProps) {
  // Determine effective view mode ('table' if explicit view==='table' or compact===true when view is unset)
  const effectiveView: 'card' | 'table' = view ?? (compact ? 'table' : 'card');

  const containerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLTableSectionElement>(null);
  const pricingTrigger = useRef<HTMLButtonElement | null>(null);
  const [pricingItemId, setPricingItemId] = useState<string | null>(null);
  const [pricingError, setPricingError] = useState(false);
  const [pricingSaving, setPricingSaving] = useState(false);
  const pricingItem = items.find(item => item.id === pricingItemId);
  const brands = useQuery({
    queryKey: ['products', 'inventory-brands', tenantId],
    queryFn: () => fetchInventoryBrands(tenantId!),
    enabled: effectiveView === 'table' && !!tenantId && items.length > 0,
  });
  const competitorPrices = useQuery({
    queryKey: ['competitorPrices', 'inventory-effective', storeId],
    queryFn: () => fetchInventoryCompetitorPrices(storeId!),
    enabled: effectiveView === 'table' && !!storeId && items.length > 0,
    staleTime: 5 * 60_000,
  });
  const [scrollMargin, setScrollMargin] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const [productAutoFit, setProductAutoFit] = useState(() => {
    try { return localStorage.getItem(PRODUCT_AUTO_FIT_STORAGE_KEY) !== 'false'; }
    catch { return true; }
  });
  const [editingCell, setEditingCell] = useState<{ rowId: string; field: string } | null>(null);
  const [openMenuRowId, setOpenMenuRowId] = useState<string | null>(null);
  const [columnWidths, setColumnWidths] = useState<Record<ResizableColumn, number>>(() => {
    try {
      const saved = localStorage.getItem(COLUMN_WIDTHS_STORAGE_KEY);
      return saved ? { ...DEFAULT_COLUMN_WIDTHS, ...JSON.parse(saved) } : DEFAULT_COLUMN_WIDTHS;
    } catch {
      return DEFAULT_COLUMN_WIDTHS;
    }
  });
  const [rowHeights, setRowHeights] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(ROW_HEIGHTS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem(COLUMN_WIDTHS_STORAGE_KEY, JSON.stringify(columnWidths));
    localStorage.setItem(PRODUCT_AUTO_FIT_STORAGE_KEY, String(productAutoFit));
  }, [columnWidths, productAutoFit]);

  useEffect(() => {
    localStorage.setItem(ROW_HEIGHTS_STORAGE_KEY, JSON.stringify(rowHeights));
  }, [rowHeights]);

  const getParent = useCallback(
    () => scrollElement || (document.querySelector('.main-content') as HTMLDivElement) || null,
    [scrollElement]
  );

  useEffect(() => {
    if (effectiveView !== 'table') return;

    const el = containerRef.current;
    const header = headerRef.current;
    const table = header?.closest('table');
    const parent = getParent();
    if (!el || !header || !table) return;

    const measure = () => {
      const outer = el.parentElement;
      if (outer) {
        const padding = getComputedStyle(outer);
        setContainerWidth(Math.max(0, outer.clientWidth
          - (parseFloat(padding.paddingLeft) || 0) - (parseFloat(padding.paddingRight) || 0) - 2));
      }
      if (!parent) return;
      const elRect = el.getBoundingClientRect();
      const parentRect = parent.getBoundingClientRect();
      setScrollMargin(elRect.top - parentRect.top + parent.scrollTop);

      // The horizontal overflow wrapper is a different scroll container from
      // main-content, so native vertical sticky cannot follow the page.
      // Translate the single real header below the sticky inventory toolbar,
      // clamped to the table bounds. It remains horizontally synchronized,
      // accessible and interactive (no cloned header or second scroll area).
      const tableRect = table.getBoundingClientRect();
      const headerHeight = header.getBoundingClientRect().height;
      const targetTop = parentRect.top + parent.clientTop + Math.max(0, toolbarHeight ?? 0);
      const offset = Math.max(0, Math.min(targetTop - tableRect.top, tableRect.height - headerHeight));
      header.style.setProperty('--inventory-header-offset', `${offset}px`);
    };

    measure();
    const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (parent) resizeObserver?.observe(parent);
    resizeObserver?.observe(el);
    resizeObserver?.observe(header);
    if (el.parentElement) resizeObserver?.observe(el.parentElement);

    parent?.addEventListener('scroll', measure, { passive: true });

    return () => {
      resizeObserver?.disconnect();
      parent?.removeEventListener('scroll', measure);
      header.style.removeProperty('--inventory-header-offset');
    };
  }, [getParent, items, effectiveView, toolbarHeight]);

  const rowVirtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: getParent,
    getItemKey: (index) => items[index]?.id ?? index,
    estimateSize: (index) => Math.max(60, rowHeights[items[index]?.id] ?? 64),
    overscan: 5,
    scrollMargin,
  });

  const resizeColumn = useCallback((column: ResizableColumn, width: number) => {
    if (column === 'product') setProductAutoFit(false);
    setColumnWidths((current) => ({ ...current, [column]: Math.round(width) }));
  }, []);

  const resetColumn = useCallback((column: ResizableColumn) => {
    if (column === 'product') setProductAutoFit(true);
    setColumnWidths((current) => ({ ...current, [column]: DEFAULT_COLUMN_WIDTHS[column] }));
  }, []);

  // Give product names useful extra room, capped so whitespace stays outside
  // the table rather than moving into a single oversized column.
  // Manual product resize opts out of auto-fit until double-click reset.
  const baseTableWidth = CHECKBOX_WIDTH + ACTION_WIDTH +
    (Object.keys(DEFAULT_COLUMN_WIDTHS) as ResizableColumn[]).reduce((sum, key) => sum + columnWidths[key], 0);
  const productExtra = productAutoFit ? Math.max(0, Math.min(containerWidth - baseTableWidth, PRODUCT_AUTO_FIT_MAX - columnWidths.product)) : 0;
  const displayedProductWidth = columnWidths.product + productExtra;
  const tableWidth = baseTableWidth + productExtra;

  const resizeRow = useCallback((itemId: string, height: number) => {
    const nextHeight = Math.max(60, Math.min(180, Math.round(height)));
    setRowHeights((current) => ({ ...current, [itemId]: nextHeight }));
  }, []);

  const virtualRows = rowVirtualizer.getVirtualItems();
  const totalSize = rowVirtualizer.getTotalSize();

  const paddingTop = virtualRows.length > 0 ? Math.max(0, virtualRows[0].start - scrollMargin) : 0;
  const paddingBottom = virtualRows.length > 0 ? totalSize - virtualRows[virtualRows.length - 1].end : 0;

  const isAllSelected = items.length > 0 && items.every((item) => selectedIds.has(item.id));
  const isSomeSelected = items.some((item) => selectedIds.has(item.id));

  const handleHeaderCheckbox = () => {
    if (onSelectAll) {
      onSelectAll(
        items.map((i) => i.id),
        !isAllSelected
      );
    }
  };

  if (items.length === 0) {
    return (
      <div className="w-full py-3">
        <div className="px-4 py-12 text-center text-sm text-text-muted bg-surface rounded-lg border border-border m-3">
          No inventory items found. Add products to start tracking stock levels.
        </div>
      </div>
    );
  }

  if (effectiveView === 'card') {
    return (
      <div className="w-full py-3">
        <InventoryCardFeed
          items={items}
          selectedIds={selectedIds}
          onToggleSelect={onToggleSelect}
          onUpdateStock={onUpdateStock}
          onViewHistory={onViewHistory}
          onEditProduct={onEditProduct}
          onDelete={onDelete}
          scrollElement={scrollElement}
          toolbarHeight={toolbarHeight}
        />
      </div>
    );
  }

  return (
    <div className="w-full py-2 px-2">
      <div
        ref={containerRef}
        tabIndex={-1}
        style={{ width: tableWidth + 2, maxWidth: '100%' }}
        className="relative overflow-x-auto rounded-xl border border-border bg-surface shadow-sm"
      >
        <table
          className="text-left border-collapse [&_th]:border-b [&_th]:border-border [&_td]:border-b [&_td]:border-border/50 dark:[&_td]:border-[#303036] dark:[&_th]:border-[#303036]"
          aria-rowcount={items.length + 1}
          aria-colcount={COLUMN_COUNT}
          style={{
            tableLayout: 'fixed',
            width: tableWidth,
          }}
        >
          <colgroup>
            <col style={{ width: CHECKBOX_WIDTH }} />
            <col style={{ width: displayedProductWidth }} />
            <col style={{ width: columnWidths.brand }} />
            <col style={{ width: columnWidths.stock }} />
            <col style={{ width: columnWidths.cost }} />
            <col style={{ width: columnWidths.mrp }} />
            <col style={{ width: columnWidths.price }} />
            <col style={{ width: columnWidths.competitor }} />
            <col style={{ width: columnWidths.margin }} />
            <col style={{ width: columnWidths.lastPurchase }} />
            <col style={{ width: ACTION_WIDTH }} />
          </colgroup>
          <thead ref={headerRef} className="border-b border-border select-none bg-muted text-xs uppercase text-muted-foreground">
            <tr>
              <th className="sticky top-0 z-20 bg-muted px-2 py-2 text-center md:left-0 md:z-30" style={{ transform: 'translateY(var(--inventory-header-offset, 0px))' }}>
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = isSomeSelected && !isAllSelected;
                  }}
                  onChange={handleHeaderCheckbox}
                  aria-label="Select all products"
                  className="rounded border-border text-primary focus:ring-primary focus:ring-offset-2 w-4 h-4 cursor-pointer accent-primary"
                />
              </th>
              <ResizableHeader column="product" label="Product" width={displayedProductWidth} onResize={resizeColumn} onReset={resetColumn} />
              <ResizableHeader column="brand" label="Brand" width={columnWidths.brand} onResize={resizeColumn} onReset={resetColumn} />
              <ResizableHeader column="stock" label="Stock / Status" width={columnWidths.stock} align="center" onResize={resizeColumn} onReset={resetColumn} />
              <ResizableHeader column="cost" label="Cost" width={columnWidths.cost} align="right" onResize={resizeColumn} onReset={resetColumn} />
              <ResizableHeader column="mrp" label="MRP" width={columnWidths.mrp} align="right" onResize={resizeColumn} onReset={resetColumn} />
              <ResizableHeader column="price" label="Price" width={columnWidths.price} align="right" onResize={resizeColumn} onReset={resetColumn} />
              <ResizableHeader column="competitor" label="Competitor Price" width={columnWidths.competitor} align="right" onResize={resizeColumn} onReset={resetColumn} />
              <ResizableHeader column="margin" label="Margin" width={columnWidths.margin} align="right" onResize={resizeColumn} onReset={resetColumn} />
              <ResizableHeader column="lastPurchase" label="Purchase" width={columnWidths.lastPurchase} align="right" onResize={resizeColumn} onReset={resetColumn} />
              <th className="sticky top-0 z-20 bg-muted px-2 py-2 text-right" style={{ transform: 'translateY(var(--inventory-header-offset, 0px))' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {paddingTop > 0 && (
              <tr aria-hidden="true">
                <td style={{ height: `${paddingTop}px` }} colSpan={COLUMN_COUNT} />
              </tr>
            )}
            {virtualRows.map((virtualRow) => {
              const item = items[virtualRow.index];
              if (!item) return null;
              return (
                <InventoryListTableRow
                  key={item.id}
                  item={item}
                  brand={brands.isError ? undefined : brands.data?.get(item.id)}
                  brandState={brands.isError ? 'error' : brands.isLoading ? 'loading' : 'ready'}
                  competitorPrice={competitorPrices.isError ? undefined : competitorPrices.data?.get(item.id)}
                  competitorState={competitorPrices.isError ? 'error' : competitorPrices.isLoading ? 'loading' : 'ready'}
                  onSmartPricing={(trigger) => {
                    pricingTrigger.current = trigger;
                    setPricingError(false);
                    setPricingItemId(item.id);
                  }}
                  rowIndex={virtualRow.index + 2}
                  virtualRowSize={virtualRow.size}
                  requestedRowHeight={Math.max(60, rowHeights[item.id] ?? 64)}
                  measureRow={rowVirtualizer.measureElement}
                  onRowHeightChange={(height) => resizeRow(item.id, height)}
                  isSelected={selectedIds.has(item.id)}
                  isOpen={openMenuRowId === item.id}
                  editingCell={editingCell}
                  setEditingCell={setEditingCell}
                  onToggleOpen={() => setOpenMenuRowId((prev) => (prev === item.id ? null : item.id))}
                  onClick={() => onUpdateStock(item)}
                  onViewHistory={() => onViewHistory?.(item)}
                  onEditProduct={() => onEditProduct?.(item)}
                  onDelete={() => onDelete?.(item)}
                  onToggleSelect={() => onToggleSelect(item.id)}
                  onInlineSave={onInlineSave}
                  storeId={storeId}
                />
              );
            })}
            {paddingBottom > 0 && (
              <tr aria-hidden="true">
                <td style={{ height: `${paddingBottom}px` }} colSpan={COLUMN_COUNT} />
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Dialog open={!!pricingItem} onOpenChange={(open) => {
        if (!open && !pricingSaving) setPricingItemId(null);
      }}>
        {pricingItem && (
          <DialogContent
            className="w-[calc(100%-2rem)] max-w-md max-h-[90dvh] overflow-y-auto rounded-lg"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (pricingTrigger.current?.isConnected) pricingTrigger.current.focus();
              else containerRef.current?.focus();
            }}
          >
            <DialogHeader>
              <DialogTitle>Smart Pricing</DialogTitle>
              <DialogDescription>{pricingItem.name}</DialogDescription>
            </DialogHeader>
            <SmartPricingEditor
              key={pricingItem.id}
              itemId={pricingItem.id}
              cost={pricingItem.cost || 0}
              mrp={pricingItem.mrp || 0}
              currentPrice={pricingItem.price || 0}
              onSave={async (price) => {
                if (!onInlineSave || !storeId || pricingSaving) return;
                setPricingSaving(true);
                setPricingError(false);
                try {
                  await onInlineSave(pricingItem.id, 'price', price);
                  setPricingItemId(null);
                } catch {
                  setPricingError(true);
                } finally { setPricingSaving(false); }
              }}
              onCancel={() => { if (!pricingSaving) setPricingItemId(null); }}
            />
            {pricingSaving && <p role="status" className="text-sm">Saving price…</p>}
            {pricingError && <p role="alert" className="text-sm text-danger">Price could not be saved. Try again.</p>}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}

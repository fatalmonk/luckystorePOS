import type { InventoryItem } from '../../types/inventory';
import React, { useCallback } from 'react';
import { MoreVertical, History, Pencil, Trash2, TrendingUp, ExternalLink } from 'lucide-react';
import { clsx } from 'clsx';
import { EditableCell } from '@/components';
import { ImageUploadZone } from '@/components';
import type { InventoryCompetitorPrice } from '../../lib/api/domains/inventoryTableMetadata';
import { CategoryPicker } from '@/components';
import { useImageUpload } from '@/hooks';
import { useMagneticHover } from '@/hooks';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { calcMarginRounded } from '@/lib/format';
import { safeHttpsUrl } from '@/lib/url';

// List-only palette backed by [data-theme="dark"] CSS tokens: quiet normal states, color reserved for exceptions.
const STATUS_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  OK: {
    bg: 'bg-[var(--inventory-list-status-ok-bg)]',
    text: 'text-[color:var(--inventory-list-status-ok-text)]',
    border: 'border-[var(--inventory-list-status-ok-border)]',
  },
  LOW: {
    bg: 'bg-[var(--inventory-list-status-low-bg)]',
    text: 'text-[color:var(--inventory-list-status-low-text)]',
    border: 'border-[var(--inventory-list-status-low-border)]',
  },
  OUT: {
    bg: 'bg-[var(--inventory-list-status-out-bg)]',
    text: 'text-[color:var(--inventory-list-status-out-text)]',
    border: 'border-[var(--inventory-list-status-out-border)]',
  },
};

function formatBDT(value?: number | null): string {
  return typeof value === 'number' && Number.isFinite(value) ? `৳${value.toLocaleString('en-BD')}` : '—';
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-BD', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

interface InventoryListTableRowProps {
  item: InventoryItem;
  brand?: string | null;
  brandState?: 'loading' | 'error' | 'ready';
  competitorPrice?: InventoryCompetitorPrice;
  competitorState?: 'loading' | 'error' | 'ready';
  onSmartPricing: (trigger: HTMLButtonElement | null) => void;
  rowIndex?: number;
  virtualRowSize: number;
  requestedRowHeight?: number;
  measureRow?: (node: HTMLTableRowElement | null) => void;
  onRowHeightChange: (height: number) => void;
  isSelected: boolean;
  isOpen: boolean;
  editingCell: { rowId: string; field: string } | null;
  setEditingCell: (cell: { rowId: string; field: string } | null) => void;
  onToggleOpen: () => void;
  onClick: () => void;
  onViewHistory: () => void;
  onEditProduct: () => void;
  onDelete: () => void;
  onToggleSelect: () => void;
  onInlineSave?: (itemId: string, field: keyof InventoryItem, value: string | number) => Promise<void>;
  onTabNavigation?: (rowId: string, field: string, direction: 'forward' | 'backward') => void;
  storeId?: string;
}

function InventoryListTableRowComponent({
  item,
  brand,
  brandState,
  competitorPrice,
  competitorState,
  onSmartPricing,
  rowIndex,
  virtualRowSize,
  requestedRowHeight,
  measureRow,
  onRowHeightChange,
  isSelected,
  isOpen,
  editingCell,
  setEditingCell,
  onToggleOpen,
  onClick,
  onViewHistory,
  onEditProduct,
  onDelete,
  onToggleSelect,
  onInlineSave,
  storeId,
}: InventoryListTableRowProps) {
  const { mutateAsync: uploadImage } = useImageUpload();

  // Fetch categories for inline editing
  const { data: categories, isLoading: categoriesLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.categories.list(),
  });

  const margin = calcMarginRounded(item.cost, item.price);
  const profitMarginVal = (typeof item.cost === 'number' && typeof item.price === 'number' && item.price > 0 && item.cost > 0) ? (item.price - item.cost) : null;
  // Use the actual price difference so a tiny loss rounded to 0% is still critical.
  const belowCost = profitMarginVal !== null && profitMarginVal < 0;
  const lowMargin = !belowCost && margin !== null && margin < 10;
  const marginLabel = belowCost ? 'Below cost' : margin === null ? 'Margin unavailable' : margin < 10 ? 'Low margin' : margin <= 25 ? 'Moderate margin' : 'Healthy margin';
  const marginColorClass = belowCost
    ? 'text-[color:var(--inventory-list-margin-below-cost)]'
    : margin === null
      ? 'text-[color:var(--inventory-list-margin-unavailable)]'
      : margin < 10
        ? 'text-[color:var(--inventory-list-margin-low)]'
        : margin <= 25
          ? 'text-[color:var(--inventory-list-margin-moderate)]'
          : 'text-[color:var(--inventory-list-margin-healthy)]';
  const competitorSourceUrl = safeHttpsUrl(competitorPrice?.competitor_product_url);

  const isEditing = (field: string) =>
    editingCell?.rowId === item.id && editingCell?.field === field;

  const handleImageUpload = async (file: File) => {
    if (!storeId) return;
    await uploadImage({
      file,
      itemId: item.id,
      storeId,
      sku: item.sku,
      barcode: item.barcode,
    });
  };

  const startEditing = (field: string) => {
    setEditingCell({ rowId: item.id, field });
  };

  const handleSave = async (field: keyof InventoryItem, value: string | number) => {
    if (!onInlineSave) {
      console.warn('onInlineSave not provided');
      setEditingCell(null);
      return;
    }
    await onInlineSave(item.id, field, value);
    setEditingCell(null);
  };

  // Price validation
  const validatePrice = (val: number) => {
    if (item.mrp && val > item.mrp) return 'Price cannot exceed MRP';
    if (val < 0) return 'Price cannot be negative';
    return null;
  };

  // Stock validation
  const validateStock = (val: number) => {
    if (val < 0) return 'Stock cannot be negative';
    if (!Number.isInteger(val)) return 'Stock must be a whole number';
    return null;
  };

  const handleCellKeyDown = (e: React.KeyboardEvent, field: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      startEditing(field);
    }
  };

  const handleRowResizePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const startY = event.clientY;
    const startHeight = virtualRowSize;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      onRowHeightChange(Math.max(60, startHeight + moveEvent.clientY - startY));
    };
    const stopResize = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', stopResize);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', stopResize, { once: true });
  };

  const actionBtnRef = useMagneticHover<HTMLButtonElement>({ strength: 20 });

  const handleMenuKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onToggleOpen();
      actionBtnRef.current?.focus();
    }
  }, [onToggleOpen, actionBtnRef]);

  return (
    <tr
      ref={measureRow}
      data-index={rowIndex === undefined ? undefined : rowIndex - 2}
      aria-rowindex={rowIndex}
      className={clsx(
        'relative group',
        isSelected && 'bg-primary/10 hover:bg-primary/15'
      )}
      style={{ height: `${requestedRowHeight ?? virtualRowSize}px` }}
    >
      <td className="relative px-2 py-1 text-center md:sticky md:left-0 md:z-10 md:bg-surface">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onToggleSelect}
          aria-label={`Select ${item.name}`}
          className="rounded border-border-default text-primary focus:ring-primary focus:ring-offset-2 w-4 h-4 cursor-pointer accent-primary"
        />
        <button
          type="button"
          aria-label={`Resize row for ${item.name}`}
          title="Drag to resize row. Double-click to reset."
          className="absolute bottom-0 left-1/2 h-2 w-7 -translate-x-1/2 cursor-row-resize touch-none group/row-resize focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
          onPointerDown={handleRowResizePointerDown}
          onDoubleClick={() => onRowHeightChange(64)}
          onKeyDown={(event) => {
            if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
            event.preventDefault();
            onRowHeightChange(virtualRowSize + (event.key === 'ArrowDown' ? 8 : -8));
          }}
        >
          <span className="absolute bottom-[3px] left-1/2 h-px w-4 -translate-x-1/2 bg-border group-hover/row-resize:bg-primary group-focus/row-resize:bg-primary" />
        </button>
      </td>

      {/* Product Name + Image */}
      <td className="px-2 py-1 group/row max-w-[400px] md:sticky md:left-[40px] md:z-10 md:bg-surface">
        <div className="flex items-center gap-2">
          <div className="relative w-12 h-12 rounded-md bg-surface-subtle flex items-center justify-center overflow-hidden flex-shrink-0">
            <ImageUploadZone
              currentImageUrl={item.image_url}
              productName={item.name}
              onUpload={handleImageUpload}
              size="m48"
              showOnHover={true}
              className="w-full h-full rounded-none"
            />
          </div>
          <div className="flex-1 min-w-0">
            {isEditing('name') ? (
              <EditableCell
                value={item.name}
                type="text"
                onSave={(val) => handleSave('name', val)}
                onCancel={() => setEditingCell(null)}
                inputClassName="w-full"
              />
            ) : (
              <div
                tabIndex={0}
                role="button"
                aria-label={`Edit product name: ${item.name}`}
                className="text-sm leading-tight font-medium text-text-primary truncate cursor-pointer rounded focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-2"
                title={item.name}
                onClick={(e) => {
                  e.stopPropagation();
                  startEditing('name');
                }}
                onKeyDown={(e) => handleCellKeyDown(e, 'name')}
              >
                {item.name}
              </div>
            )}
            {item.sku && (
              <div className="text-[length:var(--inventory-list-sku-size)] leading-tight text-[color:var(--inventory-list-sku-color)] font-mono truncate">{item.sku}</div>
            )}
            <div className="leading-tight">
              {isEditing('category_id') ? (
                <CategoryPicker
                  value={item.category_id}
                  categories={categories || []}
                  loading={categoriesLoading}
                  onChange={(categoryId) => handleSave('category_id', categoryId || '')}
                  size="sm"
                  className="w-full"
                />
              ) : (
                <div
                  tabIndex={0}
                  role="button"
                  aria-label="Change product category"
                  className="text-[11px] leading-tight text-text-secondary truncate max-w-full cursor-pointer hover:text-text-primary transition-colors rounded focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-2 inline-block"
                  onClick={(e) => {
                    e.stopPropagation();
                    startEditing('category_id');
                  }}
                  onKeyDown={(e) => handleCellKeyDown(e, 'category_id')}
                  title="Click or press Enter to change category"
                >
                  {categories?.find((c) => c.id === item.category_id)?.name ?? '—'}
                </div>
              )}
            </div>
          </div>
        </div>
      </td>

      {/* Catalog brand (read-only; no inference from name/SKU) */}
      <td className="px-2 py-1 text-xs text-text-primary">
        <div className="truncate" title={brand || undefined}>
          {brandState === 'error' ? 'Unavailable' : brandState === 'loading' ? 'Loading…' : brand || '—'}
        </div>
      </td>

      {/* Avail / Rsvd and physical status */}

      <td className="px-2 py-1 text-center whitespace-nowrap">
        <div className="flex items-center justify-center gap-2">
          {isEditing('current_qty') ? (
            <EditableCell
              value={item.current_qty}
              type="number"
              onSave={(val) => handleSave('current_qty', val)}
              onCancel={() => setEditingCell(null)}
              validate={validateStock}
              min={0}
              step={1}
            />
          ) : (
            <div 
              tabIndex={0}
              role="button"
              aria-label={`Adjust stock: ${item.current_qty} on hand, ${item.available_qty ?? item.current_qty} available, ${item.reserved_qty ?? 0} reserved`}
              className="grid grid-cols-2 gap-2 rounded-md px-1 cursor-pointer hover:bg-background-subtle transition-colors focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-2"
              onClick={(e) => {
                e.stopPropagation();
                startEditing('current_qty');
              }}
              onKeyDown={(e) => handleCellKeyDown(e, 'current_qty')}
              title="Available stock excludes reservations. On-hand status is based on physical stock."
            >
              <div className="flex items-baseline justify-center gap-1">

                <span className="tabular-nums text-sm font-semibold text-text-primary">
                  {(item.available_qty ?? item.current_qty).toLocaleString('en-BD')}
                </span>
                <span className="text-[11px] text-text-secondary font-medium">Avail</span>
              </div>

              <div className="flex items-baseline justify-center gap-1">

                <span className="tabular-nums text-sm font-semibold text-text-primary">
                  {(item.reserved_qty ?? 0).toLocaleString('en-BD')}
                </span>
                <span className="text-[11px] text-text-secondary font-medium">Rsvd</span>
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center justify-center gap-1.5">
          <span
            tabIndex={0}
            role="button"
            aria-label={`On-hand status: ${item.reorder_status}, based on ${item.current_qty} physical units on hand. Click or press Enter to update stock.`}
            title={`Based on ${item.current_qty} physical units on hand, not available quantity.`}
            className={clsx(
              'min-h-6 inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-2',
              STATUS_STYLES[item.reorder_status]?.bg,
              STATUS_STYLES[item.reorder_status]?.text,
              STATUS_STYLES[item.reorder_status]?.border
            )}
            onClick={onClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }}
          >
            {item.reorder_status}
          </span>
          <span className="text-[11px] text-text-secondary tabular-nums">
            {item.current_qty.toLocaleString('en-BD')} on hand
          </span>
        </div>
      </td>

      {/* Cost - Editable */}
      <td className="px-2 py-1 text-right whitespace-nowrap tabular-nums">
        {isEditing('cost') ? (
          <EditableCell
            value={item.cost || 0}
            type="currency"
            bdtLabel="Cost"
            onSave={(val) => handleSave('cost', val)}
            onCancel={() => setEditingCell(null)}
            inputClassName="w-full text-right font-mono text-sm"
          />
        ) : (
          <span
            tabIndex={0}
            role="button"
            aria-label={`Edit cost: ৳${item.cost || 0}`}
            className="text-sm text-text-primary cursor-pointer hover:bg-background-subtle rounded focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-2"
            onClick={(e) => {
              e.stopPropagation();
              startEditing('cost');
            }}
            onKeyDown={(e) => handleCellKeyDown(e, 'cost')}
          >
            {formatBDT(item.cost)}
          </span>
        )}
      </td>

      {/* MRP - Editable */}
      <td className="px-2 py-1 text-right whitespace-nowrap tabular-nums">
        {isEditing('mrp') ? (
          <EditableCell
            value={item.mrp || 0}
            type="currency"
            bdtLabel="MRP"
            onSave={(val) => handleSave('mrp', val)}
            onCancel={() => setEditingCell(null)}
            inputClassName="w-full text-right font-mono text-sm"
          />
        ) : (
          <span
            tabIndex={0}
            role="button"
            aria-label={`Edit MRP: ৳${item.mrp || 0}`}
            className="text-sm text-text-primary cursor-pointer hover:bg-background-subtle rounded focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-2"
            onClick={(e) => {
              e.stopPropagation();
              startEditing('mrp');
            }}
            onKeyDown={(e) => handleCellKeyDown(e, 'mrp')}
          >
            {formatBDT(item.mrp)}
          </span>
        )}
      </td>

      {/* Selling - Price */}
      <td className="px-2 py-1 text-right whitespace-nowrap tabular-nums">
        {isEditing('price') ? (
          <EditableCell
            value={item.price || 0}
            type="currency"
            bdtLabel="Selling price"
            onSave={(val) => handleSave('price', val)}
            onCancel={() => setEditingCell(null)}
            validate={validatePrice}
            inputClassName="w-full text-right font-mono text-sm"
          />
        ) : (
          <div className="flex items-center justify-end">
            <span
              tabIndex={0}
              role="button"
              aria-label={`Edit selling price: ৳${item.price || 0}`}
              className="text-sm font-semibold text-text-primary cursor-pointer hover:bg-background-subtle rounded focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-2"
              onClick={(e) => {
                e.stopPropagation();
                startEditing('price');
              }}
              onKeyDown={(e) => handleCellKeyDown(e, 'price')}
            >
              {formatBDT(item.price)}
            </span>
          </div>
        )}
      </td>

      {/* Verified effective competitor price; source and stale/manual status visible */}
      <td className="px-2 py-1 text-right tabular-nums">
        {competitorState === 'error' ? <span className="text-xs text-text-muted">Unavailable</span>
         : competitorState === 'loading' ? <span className="text-xs text-text-muted">Loading…</span>
         : competitorPrice ? (
          <div title={`${competitorPrice.competitor_name} · ${competitorPrice.status} · ${formatDate(competitorPrice.observed_at)}`}>
            <div className="text-sm font-semibold text-text-primary">{formatBDT(competitorPrice.competitor_price)}</div>
            <div className="flex items-center justify-end gap-1 text-[11px] text-text-secondary">
              <span className="truncate">{competitorPrice.competitor_name}{competitorPrice.status !== 'fresh' ? ` · ${competitorPrice.status}` : ''}</span>
              {competitorSourceUrl && (
                <a
                  href={competitorSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(event) => event.stopPropagation()}
                  className="inline-flex shrink-0 items-center justify-center rounded text-text-secondary hover:text-text-primary focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-1"
                  aria-label={`View source page for ${item.name} on ${competitorPrice.competitor_name}`}
                  title={`View source page: ${competitorSourceUrl}`}
                >
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        ) : <span className="text-text-muted" title="No verified effective competitor price">—</span>}
      </td>

      {/* Margin / Profit */}
      <td className="px-2 py-1 text-right whitespace-nowrap tabular-nums">
        {item.cost && item.price ? (
          <div className="flex flex-col items-end">
            <span className="text-sm font-semibold text-text-primary">
              ৳{(item.price - item.cost).toLocaleString('en-BD')}
            </span>
            <span
              title={marginLabel}
              aria-label={`${margin}% (${marginLabel})`}
              className={clsx('text-[11px] font-bold tabular-nums', marginColorClass)}
            >
              {margin}%
            </span>
            {(belowCost || lowMargin) && (
              <span className={clsx('text-[10px] leading-tight font-medium', marginColorClass)}>
                {marginLabel}
              </span>
            )}
          </div>
        ) : (
          <span className="text-text-muted">—</span>
        )}
      </td>

      {/* Last Purchase Date */}
      <td className="px-2 py-1 text-right text-xs text-text-secondary whitespace-nowrap">
        <span className="px-1.5 py-0.5 -mx-1">
          {formatDate(item.last_purchased_date || item.last_updated)}
        </span>
      </td>

      {/* Actions */}
      <td className="px-2 py-1 text-right">
        <div className="relative inline-block" onKeyDown={isOpen ? handleMenuKeyDown : undefined}>
          <button
            ref={actionBtnRef}
            onClick={onToggleOpen}
            aria-haspopup="menu"
            aria-expanded={isOpen}
            aria-label={`Actions menu for ${item.name}`}
            className="w-11 h-11 -my-2 flex items-center justify-center rounded-full bg-transparent hover:bg-background-subtle transition-all duration-300 ease-spring focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-2"
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-full bg-surface-raised border border-border-default/40 hover:border-border-default">
              <MoreVertical size={16} className="text-text-secondary" />
            </div>
          </button>

          {isOpen && (
            <div 
              role="menu" 
              aria-label={`Actions for ${item.name}`}
              className="absolute right-0 mt-1 w-36 rounded-md bg-surface shadow-lg border border-border-default z-20"
            >
              <button
                role="menuitem"
                onClick={() => {
                  onViewHistory();
                  onToggleOpen();
                }}
                className="w-full flex items-center gap-2 px-2 py-1 text-sm text-text-primary hover:bg-background-subtle transition-colors text-left focus:bg-background-subtle focus:outline-none"
              >
                <History size={14} />
                History
              </button>
              <button
                role="menuitem"
                onClick={() => {
                  onSmartPricing(actionBtnRef.current);
                  onToggleOpen();
                }}
                className="w-full flex items-center gap-2 px-2 py-1 text-sm text-text-primary hover:bg-background-subtle transition-colors text-left focus:bg-background-subtle focus:outline-none"
              >
                <TrendingUp size={14} />
                Smart Pricing
              </button>
              <button
                role="menuitem"
                onClick={() => {
                  onEditProduct();
                  onToggleOpen();
                }}
                className="w-full flex items-center gap-2 px-2 py-1 text-sm text-text-primary hover:bg-background-subtle transition-colors text-left focus:bg-background-subtle focus:outline-none"
              >
                <Pencil size={14} />
                Edit
              </button>
              <button
                role="menuitem"
                onClick={() => {
                  onDelete();
                  onToggleOpen();
                }}
                className="w-full flex items-center gap-2 px-2 py-1 text-sm text-danger hover:bg-danger-subtle transition-colors text-left focus:bg-danger-subtle focus:outline-none"
              >
                <Trash2 size={14} />
                Delete
              </button>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
}

export const InventoryListTableRow = React.memo(
  InventoryListTableRowComponent,
  (prevProps, nextProps) => {
    // Check if editing state of this row changed
    const wasEditing = prevProps.editingCell?.rowId === prevProps.item.id;
    const isEditing = nextProps.editingCell?.rowId === nextProps.item.id;
    if (wasEditing !== isEditing) return false;
    if (isEditing && prevProps.editingCell?.field !== nextProps.editingCell?.field) return false;

    // Check item data changes
    if (prevProps.item !== nextProps.item) return false;
    if (prevProps.brand !== nextProps.brand || prevProps.brandState !== nextProps.brandState) return false;
    if (prevProps.competitorPrice !== nextProps.competitorPrice || prevProps.competitorState !== nextProps.competitorState) return false;
    if (prevProps.requestedRowHeight !== nextProps.requestedRowHeight) return false;
    if (prevProps.isSelected !== nextProps.isSelected) return false;
    if (prevProps.isOpen !== nextProps.isOpen) return false;
    if (prevProps.virtualRowSize !== nextProps.virtualRowSize) return false;
    if (prevProps.storeId !== nextProps.storeId) return false;

    return true;
  }
);

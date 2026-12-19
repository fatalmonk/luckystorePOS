import type { InventoryItem } from '@/types/inventory';

export type InventoryStockFilter = 'all' | 'in_stock' | 'low' | 'out';
export type InventorySort =
  | 'name-asc'
  | 'name-desc'
  | 'stock-asc'
  | 'stock-desc'
  | 'margin-asc'
  | 'margin-desc'
  | 'value-asc'
  | 'value-desc';

export function matchesInventoryStockFilter(
  item: InventoryItem,
  filter: InventoryStockFilter,
): boolean {
  if (filter === 'out') return item.current_qty === 0;
  if (filter === 'low') {
    return item.current_qty > 0 && item.current_qty <= (item.min_qty ?? 5);
  }
  if (filter === 'in_stock') return item.current_qty > 0;
  return true;
}

export function sortInventoryItems(
  items: readonly InventoryItem[],
  sortBy: InventorySort,
): InventoryItem[] {
  return [...items].sort((a, b) => {
    const marginA = a.cost && a.price ? (a.price - a.cost) / a.price : 0;
    const marginB = b.cost && b.price ? (b.price - b.cost) / b.price : 0;
    const valueA = (a.price || 0) * a.current_qty;
    const valueB = (b.price || 0) * b.current_qty;

    switch (sortBy) {
      case 'name-asc':
        return a.name.localeCompare(b.name);
      case 'name-desc':
        return b.name.localeCompare(a.name);
      case 'stock-asc':
        return a.current_qty - b.current_qty;
      case 'stock-desc':
        return b.current_qty - a.current_qty;
      case 'margin-asc':
        return marginA - marginB;
      case 'margin-desc':
        return marginB - marginA;
      case 'value-asc':
        return valueA - valueB;
      case 'value-desc':
        return valueB - valueA;
      default:
        return 0;
    }
  });
}

export function getInventoryStats(items: readonly InventoryItem[]) {
  const lowStock = items.filter((item) => item.reorder_status === 'LOW').length;
  const outOfStock = items.filter((item) => item.reorder_status === 'OUT').length;
  const totalValue = items.reduce(
    (sum, item) => sum + ((item.price || 0) * item.current_qty),
    0,
  );
  const potentialGP = items.reduce((sum, item) => {
    const price = item.price;
    const cost = item.cost;
    if (
      typeof price !== 'number' ||
      !Number.isFinite(price) ||
      price <= 0 ||
      typeof cost !== 'number' ||
      !Number.isFinite(cost) ||
      cost <= 0 ||
      cost >= price
    ) {
      return sum;
    }
    return sum + (price - cost) * item.current_qty;
  }, 0);
  return { total: items.length, lowStock, outOfStock, totalValue, potentialGP };
}

export function findInventoryItemByScan(
  items: readonly InventoryItem[],
  scannedValue: string,
): InventoryItem | undefined {
  return items.find((item) => item.sku === scannedValue || item.barcode === scannedValue);
}

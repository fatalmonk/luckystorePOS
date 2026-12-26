import type { InventoryItem } from '@/types/inventory';

export function inventoryBrandCoverage(items: readonly InventoryItem[] | undefined, brands: ReadonlyMap<string, string | null> | undefined) {
  return !!items && !!brands && items.every(item => brands.has(item.id));
}

export function inventoryBrandOptions(items: readonly InventoryItem[], brands: ReadonlyMap<string, string | null>) {
  const values = new Map<string, string>();
  for (const item of items) {
    const label = brands.get(item.id)?.trim();
    if (label) { const key = label.toLocaleLowerCase(); if (!values.has(key)) values.set(key, label); }
  }
  return [...values].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
}

export function matchesInventoryBrand(itemId: string, selected: string | null, brands: ReadonlyMap<string, string | null> | undefined) {
  return selected === null || brands?.get(itemId)?.trim().toLocaleLowerCase() === selected;
}

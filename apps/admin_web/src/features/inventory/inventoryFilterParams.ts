import { ADMIN_ROUTE_PATHS } from '../../app/routePaths';

export type InventoryListFilter = 'all' | 'below-cost' | 'wishlist' | 'with-competitor-price';

/** Unknown filter values fall back to the existing active-inventory view. */
export function parseInventoryListFilter(params: URLSearchParams): InventoryListFilter {
  const filter = params.get('filter');
  return filter === 'below-cost' || filter === 'wishlist' || filter === 'with-competitor-price'
    ? filter
    : 'all';
}

/** Deep link to the inventory list filtered to items priced below cost. */
export function belowCostInventoryHref(): string {
  return `${ADMIN_ROUTE_PATHS.inventory}?filter=below-cost`;
}

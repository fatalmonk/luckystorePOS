import { ADMIN_ROUTE_PATHS } from '../../app/routePaths';

export type InventoryPriceFilter = 'all' | 'below-cost';

/** Unknown filter values fall back to the full inventory view. */
export function parseInventoryPriceFilter(params: URLSearchParams): InventoryPriceFilter {
  return params.get('filter') === 'below-cost' ? 'below-cost' : 'all';
}

/** Deep link to the inventory list filtered to items priced below cost. */
export function belowCostInventoryHref(): string {
  return `${ADMIN_ROUTE_PATHS.inventory}?filter=below-cost`;
}

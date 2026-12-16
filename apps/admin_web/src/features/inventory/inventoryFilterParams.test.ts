import { describe, expect, it } from 'vitest';
import { belowCostInventoryHref, parseInventoryPriceFilter } from './inventoryFilterParams';

describe('inventory price filter URL params', () => {
  it('recognises the below-cost deep link filter', () => {
    expect(parseInventoryPriceFilter(new URLSearchParams('filter=below-cost'))).toBe(
      'below-cost',
    );
    expect(belowCostInventoryHref()).toBe('/inventory?filter=below-cost');
  });

  it('falls back to the full inventory view for unknown or missing filters', () => {
    expect(parseInventoryPriceFilter(new URLSearchParams(''))).toBe('all');
    expect(parseInventoryPriceFilter(new URLSearchParams('filter=cheap'))).toBe('all');
  });
});

import { describe, expect, it } from 'vitest';
import { belowCostInventoryHref, parseInventoryListFilter } from './inventoryFilterParams';

describe('inventory price filter URL params', () => {
  it('recognises the below-cost deep link filter', () => {
    expect(parseInventoryListFilter(new URLSearchParams('filter=below-cost'))).toBe(
      'below-cost',
    );
    expect(belowCostInventoryHref()).toBe('/inventory?filter=below-cost');
  });

  it('falls back to the full inventory view for unknown or missing filters', () => {
    expect(parseInventoryListFilter(new URLSearchParams(''))).toBe('all');
    expect(parseInventoryListFilter(new URLSearchParams('filter=cheap'))).toBe('all');
  });

  it('opens the dedicated wishlist without changing the default filter', () => {
    expect(parseInventoryListFilter(new URLSearchParams('filter=wishlist'))).toBe('wishlist');
    expect(parseInventoryListFilter(new URLSearchParams(''))).toBe('all');
  });

  it('recognises the items-with-competitor-price filter', () => {
    expect(parseInventoryListFilter(new URLSearchParams('filter=with-competitor-price'))).toBe(
      'with-competitor-price',
    );
  });
});

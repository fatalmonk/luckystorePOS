import { describe, expect, it } from 'vitest';
import {
  assessPricingCoverage,
  hasKnownPricing,
  isBelowCostItem,
} from './pricingSignals';

describe('below-cost pricing signals', () => {
  it('requires a positive sale price and a positive recorded cost', () => {
    expect(hasKnownPricing({ price: 100, cost: 80 })).toBe(true);
    expect(hasKnownPricing({ price: 0, cost: 80 })).toBe(false);
    expect(hasKnownPricing({ price: 100, cost: 0 })).toBe(false);
    expect(hasKnownPricing({ price: -5, cost: 80 })).toBe(false);
    expect(hasKnownPricing({ price: Number.NaN, cost: 80 })).toBe(false);
    expect(hasKnownPricing({ price: 100 })).toBe(false);
    expect(hasKnownPricing({ cost: 80 })).toBe(false);
  });

  it('flags only known-priced items whose sale price is below cost', () => {
    expect(isBelowCostItem({ price: 70, cost: 80 })).toBe(true);
    expect(isBelowCostItem({ price: 80, cost: 80 })).toBe(false);
    expect(isBelowCostItem({ price: 90, cost: 80 })).toBe(false);
    // Missing/zero pricing is unknown, never an implied below-cost flag.
    expect(isBelowCostItem({ price: 0, cost: 80 })).toBe(false);
    expect(isBelowCostItem({ price: 70, cost: 0 })).toBe(false);
  });

  it('keeps unknown coverage explicit and sorts flagged items by largest loss', () => {
    const items = [
      { id: 'a', name: 'A', price: 90, cost: 100 }, // loss 10
      { id: 'b', name: 'B', price: 50, cost: 100 }, // loss 50
      { id: 'c', name: 'C', price: 120, cost: 100 }, // healthy
      { id: 'd', name: 'D', price: 0, cost: 100 }, // unknown price
      { id: 'e', name: 'E', price: 80 }, // unknown cost
      { id: 'f', name: 'F', price: 100, cost: 100 }, // break-even
    ];

    const assessment = assessPricingCoverage(items);

    expect(assessment.total).toBe(6);
    expect(assessment.known).toBe(4);
    expect(assessment.unknown).toBe(2);
    expect(assessment.belowCost.map((item) => item.id)).toEqual(['b', 'a']);
  });

  it('excludes inactive items from totals, coverage and below-cost flags', () => {
    const items = [
      { id: 'a', name: 'Active healthy', price: 120, cost: 100, is_active: true },
      { id: 'b', name: 'Inactive below-cost', price: 50, cost: 100, is_active: false },
      { id: 'c', name: 'Legacy inactive unknown', price: 0, cost: 100, active: false },
      { id: 'd', name: 'Unflagged active', price: 90, cost: 100 },
    ];

    const assessment = assessPricingCoverage(items);

    expect(assessment.total).toBe(2);
    expect(assessment.known).toBe(2);
    expect(assessment.unknown).toBe(0);
    expect(assessment.belowCost.map((item) => item.id)).toEqual(['d']);
  });

  it('treats null and undefined sources as empty coverage', () => {
    expect(assessPricingCoverage(null)).toEqual({
      total: 0,
      known: 0,
      unknown: 0,
      belowCost: [],
    });
    expect(assessPricingCoverage(undefined).total).toBe(0);
  });
});

import type { InventoryItem } from '@/types/inventory';

/**
 * A below-cost signal is only meaningful when both a positive sale price and a
 * positive recorded cost exist. Missing, null, non-numeric or non-positive
 * values are treated as unknown pricing rather than as a zero, a healthy
 * margin or a below-cost flag.
 */
export type PricingItem = Pick<InventoryItem, 'cost' | 'price'> & {
  /** Inactive rows must never enter the assessment; undefined means the source already filtered to active items. */
  is_active?: boolean;
  /** Legacy `get_inventory_list` exposes the same flag as `active`. */
  active?: boolean;
};

function isInactiveItem(item: PricingItem): boolean {
  return item.is_active === false || item.active === false;
}

export interface PricingAssessment<T extends PricingItem = InventoryItem> {
  total: number;
  known: number;
  unknown: number;
  belowCost: T[];
}

function positiveFinite(value: unknown): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function hasKnownPricing(item: PricingItem): boolean {
  return positiveFinite(item.cost) && positiveFinite(item.price);
}

export function isBelowCostItem(item: PricingItem): boolean {
  if (!hasKnownPricing(item)) return false;
  return (item.price as number) < (item.cost as number);
}

/**
 * Classifies a full inventory read for the dashboard attention card. The
 * returned assessment keeps unknown coverage explicit so callers can avoid
 * rendering an incomplete check as a verified all-clear.
 */
export function assessPricingCoverage<T extends PricingItem>(
  items: readonly T[] | null | undefined,
): PricingAssessment<T> {
  const list = (items ?? []).filter((item) => !isInactiveItem(item));
  const belowCost: T[] = [];
  let known = 0;

  for (const item of list) {
    if (hasKnownPricing(item)) {
      known += 1;
      if (isBelowCostItem(item)) belowCost.push(item);
    }
  }

  belowCost.sort((a, b) => {
    const lossA = (a.cost as number) - (a.price as number);
    const lossB = (b.cost as number) - (b.price as number);
    if (lossB !== lossA) return lossB - lossA;
    return String((a as { name?: string }).name ?? '').localeCompare(
      String((b as { name?: string }).name ?? ''),
    );
  });

  return {
    total: list.length,
    known,
    unknown: list.length - known,
    belowCost,
  };
}

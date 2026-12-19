import { describe, expect, it } from 'vitest';
import en from '../../lib/i18n/locales/en/translation.json';
import bn from '../../lib/i18n/locales/bn/translation.json';

type Dict = Record<string, unknown>;

function flattenKeys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value as Dict)
    .flatMap(([key, child]) => flattenKeys(child, prefix ? `${prefix}.${key}` : key))
    .sort();
}

function lookup(value: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (current, part) =>
        typeof current === 'object' && current !== null
          ? (current as Dict)[part]
          : undefined,
      value,
    );
}

describe('retail operations locale dictionary', () => {
  const sections = ['dashboard.needsAttention', 'dashboard.actions', 'deliveryOrders', 'inventory'];

  it('provides every string in English and Bangla with matching keys', () => {
    for (const section of sections) {
      const enSection = lookup(en, section);
      const bnSection = lookup(bn, section);
      expect(enSection).toBeTruthy();
      expect(bnSection).toBeTruthy();
      expect(flattenKeys(bnSection)).toEqual(flattenKeys(enSection));

      for (const key of flattenKeys(enSection)) {
        const enValue = lookup(enSection, key);
        const bnValue = lookup(bnSection, key);
        expect(typeof enValue).toBe('string');
        expect(typeof bnValue).toBe('string');
        expect((enValue as string).length).toBeGreaterThan(0);
        expect((bnValue as string).length).toBeGreaterThan(0);
      }
    }
  });

  it('actually translates the user-facing Bangla copy', () => {
    for (const key of [
      'title',
      'deliveryTitle',
      'pricingTitle',
      'review',
      'emptyBody',
      'pricingUnknownBody',
      'partialNoFlagsBody',
      'chipPending',
      'chipNeedsReview',
      'chipStale',
      'chipUnknown',
      'chipFailed',
      'chipHealthy',
    ]) {
      expect(lookup(bn.dashboard.needsAttention, key)).not.toBe(
        lookup(en.dashboard.needsAttention, key),
      );
    }
    // Bengali pricing copy must use বা (either): an item is unknown when the
    // sale price OR the cost is unusable — never implying both are missing.
    const bnUnknown = bn.dashboard.needsAttention.pricingUnknownBody as string;
    expect(bnUnknown).toContain('বা');
    expect(bnUnknown).not.toContain('দুটোই');
    expect(bn.dashboard.needsAttention.pricingCoveragePartial as string).toContain('বা');
    expect(bn.dashboard.actions.recordExpense).not.toBe(en.dashboard.actions.recordExpense);
    expect(bn.deliveryOrders.showAll).not.toBe(en.deliveryOrders.showAll);
    expect(bn.inventory.belowCostBanner).not.toBe(en.inventory.belowCostBanner);
    for (const key of [
      'recentActivity',
      'noActivity',
      'recentActivityUnavailable',
      'recentActivityPartial',
      'recentActivityPartialEmpty',
      'viewDeliveryOrders',
      'viewExpenses',
      'viewDailySales',
      'activityDailySales',
    ]) {
      expect(lookup(bn.dashboard, key)).toBeTruthy();
      expect(lookup(bn.dashboard, key)).not.toBe(lookup(en.dashboard, key));
    }
  });

  it('keeps required interpolation placeholders in both languages', () => {
    const placeholders: Array<[string, string[]]> = [
      ['dashboard.needsAttention.pendingCountOne', ['count']],
      ['dashboard.needsAttention.pendingCountOther', ['count']],
      ['dashboard.needsAttention.oldestWaiting', ['age']],
      ['dashboard.needsAttention.pricingCoveragePartial', ['unknown', 'total']],
      ['dashboard.needsAttention.belowCostCountOne', ['count']],
      ['dashboard.needsAttention.belowCostCountOther', ['count']],
      ['dashboard.needsAttention.pricingUpdated', ['age']],
      ['dashboard.needsAttention.pricingItemDetail', ['price', 'cost']],
      ['dashboard.needsAttention.pricingBelowCostBy', ['amount']],
      ['dashboard.needsAttention.reviewPricingItem', ['name']],
      ['dashboard.needsAttention.pricingMore', ['count']],
      ['dashboard.needsAttention.partialNoFlagsTitle', ['known']],
      ['dashboard.needsAttention.pricingEmptyBody', ['count']],
      ['deliveryOrders.strictBanner', ['status', 'sort']],
      ['deliveryOrders.emptyStrict', ['status']],
    ];

    for (const [path, names] of placeholders) {
      for (const locale of [en, bn]) {
        const value = lookup(locale, path);
        expect(typeof value).toBe('string');
        for (const name of names) {
          expect(value as string).toContain(`{{${name}}}`);
        }
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  buildRecentActivities,
  deriveRecentActivityState,
  toActivitySourceStatus,
  type ActivitySourceStatus,
  type ActivityTranslate,
} from './recentActivityState';

const t: ActivityTranslate = (key, options) => {
  const templates: Record<string, string> = {
    'dashboard.activityDeliveryOrder': 'Delivery order {{orderNumber}}',
    'dashboard.activityExpense': 'Expense: {{category}}',
    'dashboard.activityDailySales': 'Daily sales recorded',
  };
  const template = templates[key] ?? key;
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
    String((options?.[name] as string) ?? ''),
  );
};

const iso = (offsetMinutes: number) =>
  new Date(Date.now() - offsetMinutes * 60 * 1000).toISOString();

describe('deriveRecentActivityState', () => {
  const all = (status: ActivitySourceStatus): ActivitySourceStatus[] => [status, status, status];

  it('reports unavailable only when every source failed', () => {
    expect(deriveRecentActivityState(all('error'))).toBe('unavailable');
  });

  it('reports partial when any source failed and not all failed', () => {
    // Error + loading = partial (some sources definitively failed).
    expect(deriveRecentActivityState(['error', 'error', 'loading'])).toBe('partial');
    expect(deriveRecentActivityState(['error', 'loading', 'loading'])).toBe('partial');
    // Error + success = partial.
    expect(deriveRecentActivityState(['error', 'success', 'success'])).toBe('partial');
    expect(deriveRecentActivityState(['success', 'error', 'success'])).toBe('partial');
    expect(deriveRecentActivityState(['success', 'success', 'error'])).toBe('partial');
  });

  it('reports loading only when no source has failed and nothing has succeeded yet', () => {
    expect(deriveRecentActivityState(all('loading'))).toBe('loading');
    // No failures, some loading, no successes = loading.
    expect(deriveRecentActivityState(['loading', 'loading', 'success'])).toBe('ready');
    expect(deriveRecentActivityState(['loading', 'success', 'loading'])).toBe('ready');
  });

  it('reports ready when no source failed', () => {
    expect(deriveRecentActivityState(all('success'))).toBe('ready');
    expect(deriveRecentActivityState(['success', 'loading', 'loading'])).toBe('ready');
  });

  it('maps react-query statuses onto activity source states', () => {
    expect(toActivitySourceStatus('error')).toBe('error');
    expect(toActivitySourceStatus('pending')).toBe('loading');
    expect(toActivitySourceStatus('success')).toBe('success');
  });
});

describe('buildRecentActivities', () => {
  it('merges delivery orders, expenses and daily sales newest first, capped at five', () => {
    const activities = buildRecentActivities(
      [
        { id: 'o1', order_number: 'ORD-1', total: 450, created_at: iso(10) },
        { id: 'o2', order_number: 'ORD-2', total: 300, created_at: iso(200) },
      ],
      [{ id: 'e1', category: 'Utilities', amount: 120, expense_date: iso(60) }],
      [{ id: 'd1', sale_date: '2000-01-01', total_sales: 900, created_at: iso(30) }],
      t,
    );

    expect(activities.map((a) => a.id)).toEqual([
      'order-o1',
      'expense-e1',
      'order-o2',
      'daily-sale-d1',
    ]);
    expect(activities[0].title).toBe('Delivery order ORD-1');
    expect(activities[1].title).toBe('Expense: Utilities');
    expect(activities[3].title).toBe('Daily sales recorded');
  });

  it('skips rows with missing or invalid timestamps and zero-value daily sales', () => {
    const activities = buildRecentActivities(
      [
        { id: 'no-date', order_number: 'ORD-X', total: 100 },
        { id: 'bad-date', order_number: 'ORD-Y', total: 100, created_at: 'not-a-date' },
      ],
      [{ id: 'e-no-date', category: 'Rent', amount: 500 }],
      [
        { id: 'd-zero', sale_date: '2026-12-18', total_sales: 0, created_at: iso(5) },
        // No created_at and no sale_date: nothing usable to timestamp the row.
        { id: 'd-no-date', total_sales: 100 },
      ],
      t,
    );

    expect(activities).toEqual([]);
  });

  it('returns an empty list when every source succeeded with no activity', () => {
    expect(buildRecentActivities([], [], [], t)).toEqual([]);
  });

  it('caps the feed at five items', () => {
    const orders = Array.from({ length: 7 }, (_, i) => ({
      id: `o${i}`,
      order_number: `ORD-${i}`,
      total: 100,
      created_at: iso(i + 1),
    }));
    const activities = buildRecentActivities(orders, [], [], t);
    expect(activities).toHaveLength(5);
  });

  it('falls back to component amounts for daily sales without total_sales', () => {
    const activities = buildRecentActivities(
      [],
      [],
      [
        {
          id: 'd1',
          sale_date: '2026-12-18',
          cash_amount: 400,
          bkash_amount: 200,
          credit_amount: 100,
          created_at: iso(15),
        },
      ],
      t,
    );
    expect(activities).toHaveLength(1);
    expect(activities[0].amount).toBeTruthy();
  });

  it('uses the sale date instead of a later batch-import timestamp', () => {
    const activities = buildRecentActivities(
      [],
      [],
      [{
        id: 'historical',
        sale_date: '2020-01-02',
        total_sales: 100,
        created_at: '2026-12-18T12:00:00.000Z',
      }],
      t,
    );

    expect(activities[0].timestamp.getTime()).toBe(new Date(2020, 0, 2).getTime());
  });

  it('falls back to created_at when sale_date is invalid', () => {
    const createdAt = '2026-12-18T12:00:00.000Z';
    const activities = buildRecentActivities(
      [],
      [],
      [{
        id: 'invalid-sale-date',
        sale_date: 'not-a-date',
        total_sales: 100,
        created_at: createdAt,
      }],
      t,
    );

    expect(activities).toHaveLength(1);
    expect(activities[0].timestamp.toISOString()).toBe(createdAt);
  });
});

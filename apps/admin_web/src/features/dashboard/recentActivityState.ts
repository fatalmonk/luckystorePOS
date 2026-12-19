import { parseISO, isValid } from 'date-fns';
import { formatCurrency } from '../../lib/format';
import type { ActivityItem } from './RecentActivity';

/** Minimal translate surface used by the activity builder (react-i18next TFunction compatible). */
export type ActivityTranslate = (key: string, options?: Record<string, unknown>) => string;

export interface DeliveryOrderActivitySource {
  id: string;
  order_number?: string;
  customer_name?: string;
  total?: number;
  created_at?: string;
}

export interface ExpenseActivitySource {
  id: string;
  category?: string;
  vendor_name?: string;
  description?: string;
  amount?: number;
  expense_date?: string;
  created_at?: string;
}

export interface DailySalesActivitySource {
  id: string;
  sale_date?: string;
  total_sales?: number;
  cash_amount?: number;
  bkash_amount?: number;
  credit_amount?: number;
  created_at?: string;
}

/**
 * Per-source query state, reduced to the three states the activity feed cares
 * about: still loading, failed, or succeeded (with or without rows).
 */
export type ActivitySourceStatus = 'loading' | 'error' | 'success';

/**
 * Aggregate state for the Recent Activity feed:
 * - `unavailable`: every relevant source failed.
 * - `loading`: nothing has failed and nothing has succeeded yet.
 * - `partial`: at least one source failed while at least one source succeeded.
 * - `ready`: no source failed.
 */
export type RecentActivityState = 'loading' | 'unavailable' | 'partial' | 'ready';

export function deriveRecentActivityState(
  sources: readonly ActivitySourceStatus[],
): RecentActivityState {
  if (sources.length === 0) return 'ready';
  const errors = sources.filter((s) => s === 'error').length;
  const loading = sources.filter((s) => s === 'loading').length;
  const success = sources.length - errors - loading;
  if (errors === sources.length) return 'unavailable';
  // Any error (with successes or still-loading sources) = partial.
  // This ensures we never show "loading" when some sources have definitively failed.
  if (errors > 0) return 'partial';
  // No errors, but nothing succeeded yet and something is still loading = loading.
  if (success === 0 && loading > 0) return 'loading';
  // No errors, at least one success = ready (show available data).
  return 'ready';
}

/** Maps a react-query status onto the activity source states. */
export function toActivitySourceStatus(queryStatus: string): ActivitySourceStatus {
  if (queryStatus === 'error') return 'error';
  if (queryStatus === 'pending') return 'loading';
  return 'success';
}

/**
 * Pure builder for the Recent Activity feed. Merges delivery orders, expenses
 * and daily sales into one newest-first list capped at five items. Rows with
 * missing or invalid timestamps are skipped; zero-value daily sales are not
 * treated as activity.
 */
export function buildRecentActivities(
  deliveryOrders: readonly DeliveryOrderActivitySource[],
  expenses: readonly ExpenseActivitySource[],
  dailySales: readonly DailySalesActivitySource[],
  t: ActivityTranslate,
): ActivityItem[] {
  const items: ActivityItem[] = [];

  for (const ord of deliveryOrders) {
    if (!ord.created_at) continue;
    const timestamp = parseISO(ord.created_at);
    if (!isValid(timestamp)) continue;
    items.push({
      id: `order-${ord.id}`,
      type: 'sale',
      title: t('dashboard.activityDeliveryOrder', { orderNumber: ord.order_number || ord.id }),
      description: ord.customer_name || undefined,
      timestamp,
      amount: formatCurrency(Number(ord.total || 0)),
    });
  }

  for (const exp of expenses) {
    const rawDate = exp.created_at || exp.expense_date;
    if (!rawDate) continue;
    const timestamp = parseISO(rawDate);
    if (!isValid(timestamp)) continue;
    items.push({
      id: `expense-${exp.id}`,
      type: 'expense',
      title: t('dashboard.activityExpense', { category: exp.category || 'Expense' }),
      description: exp.vendor_name || exp.description || undefined,
      timestamp,
      amount: formatCurrency(Number(exp.amount || 0)),
    });
  }

  for (const ds of dailySales) {
    const total = Number(
      ds.total_sales ??
        (Number(ds.cash_amount || 0) +
          Number(ds.bkash_amount || 0) +
          Number(ds.credit_amount || 0)),
    );
    if (total <= 0) continue;
    const saleDate = ds.sale_date ? parseISO(ds.sale_date) : null;
    const timestamp =
      saleDate && isValid(saleDate)
        ? saleDate
        : ds.created_at
          ? parseISO(ds.created_at)
          : null;
    if (!timestamp || !isValid(timestamp)) continue;
    items.push({
      id: `daily-sale-${ds.id}`,
      type: 'sale',
      title: t('dashboard.activityDailySales'),
      description: ds.sale_date || undefined,
      timestamp,
      amount: formatCurrency(total),
    });
  }

  return items
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, 5);
}

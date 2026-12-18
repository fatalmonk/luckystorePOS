import { supabase } from "@/lib/supabase";
import type { Json } from "@/lib/database.types";

interface DashboardStats {
  /** Completed sales from CURRENT_DATE, as returned by the RPC. null means the RPC returned no value (no sales today). */
  today_sales: number | null;
  user?: { name: string };
  [key: string]: Json | undefined;
}

interface MissingMetrics {
  toReceive: number;
  toGive: number;
  totalBalance: number;
}

interface MonthlyTrend {
  sales: { amount: number; trend: number };
  purchase: { amount: number; trend: number };
  expense: { amount: number; trend: number };
}

interface RetailKpis {
  atv: number;
  upt: number;
  gross_margin_pct: number;
  [key: string]: Json | undefined;
}

export interface CashflowData {
  day: string;
  income: number;
  expense: number;
  net: number;
}

const DASHBOARD_PAGE_SIZE = 1000;

/**
 * `public.orders` is the storefront delivery-order table: its only write path is
 * the storefront checkout RPC (`create_order_with_stock_idempotent`) and every
 * row carries delivery columns (customer_address, delivery_fee, delivery_slot).
 * The admin app already treats the whole table as delivery orders. These
 * constants are the single source of truth for that population so the homepage
 * summary and the strict queue can never drift apart.
 */
export const DELIVERY_ORDERS_TABLE = 'orders' as const;

export const DELIVERY_ORDER_STATUSES = [
  'pending',
  'confirmed',
  'preparing',
  'out_for_delivery',
  'delivered',
  'cancelled',
] as const;

export type DeliveryOrderStatus = (typeof DELIVERY_ORDER_STATUSES)[number];

export const PENDING_DELIVERY_STATUS: DeliveryOrderStatus = 'pending';

export interface PendingDeliverySummary {
  count: number;
  /** Oldest pending created_at, or null when the timestamp is unusable. */
  oldestCreatedAt: string | null;
}

export interface DeliveryOrderQueueOptions {
  status?: DeliveryOrderStatus;
  sort?: 'newest' | 'oldest';
}

/** Fetches every page while preserving the ordering defined by the page query. */
async function fetchAllPages<T>(fetchPage: (offset: number) => Promise<T[]>) {
  const rows: T[] = [];
  for (let offset = 0; ; offset += DASHBOARD_PAGE_SIZE) {
    const page = await fetchPage(offset);
    rows.push(...page);
    if (page.length < DASHBOARD_PAGE_SIZE) return rows;
  }
}

/** Reads one descending-date page of daily sales for a store. */
async function fetchDailySalesPage(storeId: string, offset: number) {
  const { data, error } = await supabase
    .from('daily_sales')
    .select('*')
    .eq('store_id', storeId)
    .order('sale_date', { ascending: false })
    .range(offset, offset + DASHBOARD_PAGE_SIZE - 1);
  if (error) throw error;
  return data || [];
}

/** Reads one descending-date page of expenses, with an ID tie-breaker. */
async function fetchExpensesPage(storeId: string, offset: number) {
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('store_id', storeId)
    .order('expense_date', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + DASHBOARD_PAGE_SIZE - 1);
  if (error) throw error;
  return data || [];
}

export const dashboard = {
  getDeliveryOrders: async (storeId: string) => {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false })
      .limit(5);
    if (error) throw error;
    return data || [];
  },
  /**
   * Exact count of pending delivery orders plus the oldest created_at for one
   * store. Only `id` and `created_at` are selected: no customer, contact,
   * amount or item data leaves the database for the summary.
   *
   * The predicate here is intentionally identical to the strict queue read
   * (`getDeliveryOrdersForQueue` with status `pending`): same table, same store
   * scope, same status constant.
   */
  getPendingDeliverySummary: async (storeId: string): Promise<PendingDeliverySummary> => {
    const { data, count, error } = await supabase
      .from(DELIVERY_ORDERS_TABLE)
      .select('id, created_at', { count: 'exact' })
      .eq('store_id', storeId)
      .eq('status', PENDING_DELIVERY_STATUS)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(1);
    if (error) throw error;
    // A missing exact count is an unusable response, not a zero. Throwing keeps
    // the card in its unavailable state instead of claiming an all-clear.
    if (typeof count !== 'number') {
      throw new Error('Pending delivery summary did not return an exact count');
    }
    const oldest = Array.isArray(data) && data.length > 0 ? data[0]?.created_at : null;
    return {
      count,
      oldestCreatedAt: typeof oldest === 'string' && oldest.length > 0 ? oldest : null,
    };
  },
  /**
   * Store-scoped delivery-order read used by the strict queue. Optionally pins
   * one exact status and always applies a deterministic order (created_at with
   * the unique `id` as tie-breaker). Uses cursor-based pagination to avoid
   * Supabase's 1000-row limit.
   */
  getDeliveryOrdersForQueue: async (
    storeId: string,
    options: DeliveryOrderQueueOptions & { cursor?: { created_at: string; id: string }; limit?: number } = {}
  ) => {
    const ascending = options.sort === 'oldest';
    const limit = options.limit ?? DASHBOARD_PAGE_SIZE;
    let query = supabase
      .from(DELIVERY_ORDERS_TABLE)
      .select('*')
      .eq('store_id', storeId);
    if (options.status) {
      query = query.eq('status', options.status);
    }
    if (options.cursor) {
      if (ascending) {
        query = query.or(`created_at.gt.${options.cursor.created_at},and(created_at.eq.${options.cursor.created_at},id.gt.${options.cursor.id})`);
      } else {
        query = query.or(`created_at.lt.${options.cursor.created_at},and(created_at.eq.${options.cursor.created_at},id.lt.${options.cursor.id})`);
      }
    }
    const { data, error } = await query
      .order('created_at', { ascending })
      .order('id', { ascending })
      .limit(limit);
    if (error) throw error;
    return data || [];
  },
  /** Loads every daily sales row in descending date order for dashboard totals and charts. */
  getDailySales: async (storeId: string) => {
    return fetchAllPages((offset) => fetchDailySalesPage(storeId, offset));
  },
  /** Loads every expense row in deterministic descending date order for the breakdown. */
  getExpenses: async (storeId: string) => {
    return fetchAllPages((offset) => fetchExpensesPage(storeId, offset));
  },
  getStats: async (storeId: string): Promise<DashboardStats> => {
    const { data, error } = await supabase.rpc('get_manager_dashboard_stats', { p_store_id: storeId });
    if (error) throw error;
    // Returns jsonb — data is the object directly, not an array. The function
    // emits `today_sales` (CURRENT_DATE); it never emits an all-time
    // `total_sales`, so reading that field here would always render 0.
    const row = (data as any) || {};
    const raw = row.today_sales;
    // Preserve null for missing/no-sales-today; reject NaN/Infinity.
    const today_sales =
      raw === null || raw === undefined || !Number.isFinite(raw)
        ? null
        : Number(raw);
    return {
      today_sales,
      user: row.user ?? undefined,
    };
  },
  getMissingMetrics: async (storeId: string): Promise<MissingMetrics> => {
    const { data, error } = await supabase.rpc('get_dashboard_missing_metrics', { p_store_id: storeId });
    if (error) throw error;
    const row = (data as any) || {};
    return {
      toReceive: Number(row.toReceive ?? 0),
      toGive: Number(row.toGive ?? 0),
      totalBalance: Number(row.totalBalance ?? 0),
    };
  },
  getMonthlyTrend: async (storeId: string): Promise<MonthlyTrend> => {
    const { data, error } = await supabase.rpc('get_monthly_trend_metrics', { p_store_id: storeId });
    if (error) throw error;
    const row = (data as any) || {};
    return {
      sales: row.sales ?? { amount: 0, trend: 0 },
      purchase: row.purchase ?? { amount: 0, trend: 0 },
      expense: row.expense ?? { amount: 0, trend: 0 },
    };
  },
  getRetailKpis: async (storeId: string, days = 30): Promise<RetailKpis> => {
    const { data, error } = await supabase.rpc('get_retail_kpis', { p_store_id: storeId, p_days: days });
    if (error) throw error;
    const row = (data as any) || {};
    return {
      atv: Number(row.atv ?? 0),
      upt: Number(row.upt ?? 0),
      gross_margin_pct: Number(row.gross_margin_pct ?? 0),
    };
  },
  getCashflowData: async (storeId: string, days = 7): Promise<CashflowData[]> => {
    // Returns SETOF — supabase.rpc() returns an array here
    const { data, error } = await supabase.rpc('get_cashflow_data', { p_store_id: storeId, p_days: days });
    if (error) throw error;
    return (data as unknown as CashflowData[]) || [];
  },
  getLowStock: async (storeId: string) => {
    // Returns SETOF — supabase.rpc() returns an array here
    const { data, error } = await supabase.rpc('get_low_stock_items', { p_store_id: storeId });
    if (error) throw error;
    return data || [];
  },
};

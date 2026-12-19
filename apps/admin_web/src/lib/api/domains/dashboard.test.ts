import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  order: vi.fn(),
  limit: vi.fn(),
  range: vi.fn(),
}));

vi.mock('@/lib/supabase', () => ({ supabase: { from: mocks.from, rpc: mocks.rpc } }));

import { dashboard } from './dashboard';

describe('dashboard API queries', () => {
  beforeEach(() => {
    mocks.from.mockReset();
    mocks.rpc.mockReset();
    mocks.select.mockReset();
    mocks.eq.mockReset();
    mocks.order.mockReset();
    mocks.limit.mockReset();
    mocks.range.mockReset();

    const response = { data: [{ id: 'row-1' }], error: null };
    const builder = {
      select: mocks.select,
      eq: mocks.eq,
      order: mocks.order,
      limit: mocks.limit,
      range: mocks.range,
      then: (resolve: (value: typeof response) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(response).then(resolve, reject),
    };
    mocks.from.mockReturnValue(builder);
    mocks.select.mockReturnValue(builder);
    mocks.eq.mockReturnValue(builder);
    mocks.order.mockReturnValue(builder);
    mocks.limit.mockReturnValue(builder);
    mocks.range.mockReturnValue(builder);
  });

  it('loads five recent delivery orders for the selected store', async () => {
    await expect(dashboard.getDeliveryOrders('store-1')).resolves.toEqual([{ id: 'row-1' }]);

    expect(mocks.from).toHaveBeenCalledWith('orders');
    expect(mocks.select).toHaveBeenCalledWith('*');
    expect(mocks.eq).toHaveBeenCalledWith('store_id', 'store-1');
    expect(mocks.order).toHaveBeenCalledWith('created_at', { ascending: false });
    expect(mocks.limit).toHaveBeenCalledWith(5);
  });

  it('loads daily sales through the dashboard data boundary', async () => {
    await expect(dashboard.getDailySales('store-1')).resolves.toEqual([{ id: 'row-1' }]);

    expect(mocks.from).toHaveBeenCalledWith('daily_sales');
    expect(mocks.eq).toHaveBeenCalledWith('store_id', 'store-1');
    expect(mocks.order).toHaveBeenCalledWith('sale_date', { ascending: false });
  });

  it('paginates all daily sales while retaining descending sale-date order', async () => {
    const firstPage = Array.from({ length: 1000 }, (_, id) => ({ id, sale_date: '2026-11-06' }));
    const lastPage = [{ id: 1000, sale_date: '2026-11-05' }];
    const response = (rows: typeof firstPage) => ({ data: rows, error: null });
    const builder = {
      select: mocks.select,
      eq: mocks.eq,
      order: mocks.order,
      range: mocks.range,
      then: (resolve: (value: ReturnType<typeof response>) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(response(mocks.range.mock.calls.length === 1 ? firstPage : lastPage)).then(resolve, reject),
    };
    mocks.from.mockReturnValue(builder);
    mocks.select.mockReturnValue(builder);
    mocks.eq.mockReturnValue(builder);
    mocks.order.mockReturnValue(builder);
    mocks.range.mockReturnValue(builder);

    const rows = await dashboard.getDailySales('store-1');

    expect(rows).toHaveLength(1001);
    expect(rows[0].sale_date).toBe('2026-11-06');
    expect(rows.at(-1)?.sale_date).toBe('2026-11-05');
    expect(mocks.order).toHaveBeenCalledWith('sale_date', { ascending: false });
    expect(mocks.range.mock.calls).toEqual([[0, 999], [1000, 1999]]);
  });

  it('loads expenses through the dashboard data boundary', async () => {
    await expect(dashboard.getExpenses('store-1')).resolves.toEqual([{ id: 'row-1' }]);

    expect(mocks.from).toHaveBeenCalledWith('expenses');
    expect(mocks.eq).toHaveBeenCalledWith('store_id', 'store-1');
    expect(mocks.order).toHaveBeenCalledWith('expense_date', { ascending: false });
  });

  it('paginates expenses with deterministic descending-date ordering', async () => {
    const firstPage = Array.from({ length: 1000 }, (_, id) => ({ id, expense_date: '2026-11-06' }));
    const lastPage = [{ id: 1000, expense_date: '2026-11-05' }];
    const response = (rows: typeof firstPage) => ({ data: rows, error: null });
    const builder = {
      select: mocks.select,
      eq: mocks.eq,
      order: mocks.order,
      range: mocks.range,
      then: (resolve: (value: ReturnType<typeof response>) => unknown, reject?: (reason: unknown) => unknown) =>
        Promise.resolve(response(mocks.range.mock.calls.length === 1 ? firstPage : lastPage)).then(resolve, reject),
    };
    mocks.from.mockReturnValue(builder);
    mocks.select.mockReturnValue(builder);
    mocks.eq.mockReturnValue(builder);
    mocks.order.mockReturnValue(builder);
    mocks.range.mockReturnValue(builder);

    const rows = await dashboard.getExpenses('store-1');

    expect(rows).toHaveLength(1001);
    expect(rows.at(-1)?.expense_date).toBe('2026-11-05');
    expect(mocks.order).toHaveBeenNthCalledWith(1, 'expense_date', { ascending: false });
    expect(mocks.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false });
    expect(mocks.range.mock.calls).toEqual([[0, 999], [1000, 1999]]);
  });
});

describe('manager dashboard stats', () => {
  it('maps the RPC today_sales window to a nonzero today_sales value', async () => {
    mocks.rpc.mockResolvedValue({ data: { today_sales: 4821.5 }, error: null });

    await expect(dashboard.getStats('store-1')).resolves.toEqual({
      today_sales: 4821.5,
      user: undefined,
    });
    expect(mocks.rpc).toHaveBeenCalledWith('get_manager_dashboard_stats', {
      p_store_id: 'store-1',
    });
  });

  it('never substitutes an all-time total_sales field for the daily figure', async () => {
    mocks.rpc.mockResolvedValue({ data: { total_sales: 999999 }, error: null });

    await expect(dashboard.getStats('store-1')).resolves.toMatchObject({ today_sales: null });
  });

  it('returns null when today_sales key is missing', async () => {
    mocks.rpc.mockResolvedValue({ data: {}, error: null });

    await expect(dashboard.getStats('store-1')).resolves.toMatchObject({ today_sales: null });
  });

  it('returns null when today_sales is explicitly null', async () => {
    mocks.rpc.mockResolvedValue({ data: { today_sales: null }, error: null });

    await expect(dashboard.getStats('store-1')).resolves.toMatchObject({ today_sales: null });
  });

  it('returns null for NaN', async () => {
    mocks.rpc.mockResolvedValue({ data: { today_sales: NaN }, error: null });

    await expect(dashboard.getStats('store-1')).resolves.toMatchObject({ today_sales: null });
  });

  it('returns null for Infinity', async () => {
    mocks.rpc.mockResolvedValue({ data: { today_sales: Infinity }, error: null });

    await expect(dashboard.getStats('store-1')).resolves.toMatchObject({ today_sales: null });
  });

  it('returns null for -Infinity', async () => {
    mocks.rpc.mockResolvedValue({ data: { today_sales: -Infinity }, error: null });

    await expect(dashboard.getStats('store-1')).resolves.toMatchObject({ today_sales: null });
  });

  it('returns 0 when today_sales is explicitly zero', async () => {
    mocks.rpc.mockResolvedValue({ data: { today_sales: 0 }, error: null });

    await expect(dashboard.getStats('store-1')).resolves.toMatchObject({ today_sales: 0 });
  });

  it('propagates an RPC failure instead of reporting zero sales', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('permission denied') });

    await expect(dashboard.getStats('store-1')).rejects.toThrow('permission denied');
  });
});

describe('pending delivery summary', () => {
  function installBuilder(response: { data: unknown; count?: number | null; error?: unknown }) {
    const builder: any = {};
    for (const method of ['select', 'eq', 'order', 'limit']) {
      builder[method] = vi.fn(() => builder);
    }
    builder.then = (resolve: (value: typeof response) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(response).then(resolve, reject);
    mocks.from.mockReturnValue(builder);
    return builder;
  }

  it('returns the exact pending count and oldest created_at for one store', async () => {
    const builder = installBuilder({
      data: [{ id: 'order-3', created_at: '2026-12-01T08:00:00Z' }],
      count: 7,
      error: null,
    });

    await expect(dashboard.getPendingDeliverySummary('store-1')).resolves.toEqual({
      count: 7,
      oldestCreatedAt: '2026-12-01T08:00:00Z',
    });

    expect(mocks.from).toHaveBeenCalledWith('orders');
    expect(builder.select).toHaveBeenCalledWith('id, created_at', { count: 'exact' });
    expect(builder.eq).toHaveBeenNthCalledWith(1, 'store_id', 'store-1');
    expect(builder.eq).toHaveBeenNthCalledWith(2, 'status', 'pending');
    expect(builder.order).toHaveBeenNthCalledWith(1, 'created_at', { ascending: true });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'id', { ascending: true });
    expect(builder.limit).toHaveBeenCalledWith(1);
  });

  it('returns count 0 and no timestamp for a confirmed empty store', async () => {
    installBuilder({ data: [], count: 0, error: null });

    await expect(dashboard.getPendingDeliverySummary('store-1')).resolves.toEqual({
      count: 0,
      oldestCreatedAt: null,
    });
  });

  it('keeps a positive count even when the oldest row has no usable timestamp', async () => {
    installBuilder({ data: [], count: 4, error: null });

    await expect(dashboard.getPendingDeliverySummary('store-1')).resolves.toEqual({
      count: 4,
      oldestCreatedAt: null,
    });
  });

  it('treats a missing exact count as an error rather than a false zero', async () => {
    installBuilder({ data: [], count: null, error: null });

    await expect(dashboard.getPendingDeliverySummary('store-1')).rejects.toThrow(
      'Pending delivery summary did not return an exact count',
    );
  });

  it('propagates a denied or failed read', async () => {
    installBuilder({ data: null, count: null, error: new Error('permission denied') });

    await expect(dashboard.getPendingDeliverySummary('store-1')).rejects.toThrow('permission denied');
  });
});

describe('strict delivery queue', () => {
  function installBuilder(response: { data: unknown; error?: unknown }) {
    const builder: any = {};
    for (const method of ['select', 'eq', 'order', 'limit', 'or']) {
      builder[method] = vi.fn(() => builder);
    }
    builder.then = (resolve: (value: typeof response) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(response).then(resolve, reject);
    mocks.from.mockReturnValue(builder);
    return builder;
  }

  it('pins one status and orders oldest-first with a unique tie-breaker', async () => {
    const builder = installBuilder({ data: [{ id: 'order-1' }], error: null });

    await expect(
      dashboard.getDeliveryOrdersForQueue('store-1', { status: 'pending', sort: 'oldest' }),
    ).resolves.toEqual([{ id: 'order-1' }]);

    expect(mocks.from).toHaveBeenCalledWith('orders');
    expect(builder.select).toHaveBeenCalledWith('*');
    expect(builder.eq).toHaveBeenNthCalledWith(1, 'store_id', 'store-1');
    expect(builder.eq).toHaveBeenNthCalledWith(2, 'status', 'pending');
    expect(builder.order).toHaveBeenNthCalledWith(1, 'created_at', { ascending: true });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'id', { ascending: true });
    expect(builder.limit).toHaveBeenCalledWith(1000);
  });

  it('keeps the default view unfiltered and newest-first', async () => {
    const builder = installBuilder({ data: [], error: null });

    await dashboard.getDeliveryOrdersForQueue('store-1', { sort: 'newest' });

    expect(builder.eq).toHaveBeenCalledTimes(1);
    expect(builder.eq).toHaveBeenCalledWith('store_id', 'store-1');
    expect(builder.order).toHaveBeenNthCalledWith(1, 'created_at', { ascending: false });
    expect(builder.order).toHaveBeenNthCalledWith(2, 'id', { ascending: false });
    expect(builder.limit).toHaveBeenCalledWith(1000);
  });

  it('constrains the page size when a cursor limit is supplied', async () => {
    const builder = installBuilder({ data: [{ id: 'order-9' }], error: null });
    const cursor = { created_at: '2026-12-01T08:00:00Z', id: 'order-8' };

    await expect(
      dashboard.getDeliveryOrdersForQueue('store-1', { cursor, limit: 25 }),
    ).resolves.toEqual([{ id: 'order-9' }]);

    expect(builder.or).toHaveBeenCalledWith(
      'created_at.lt."2026-12-01T08:00:00Z",and(created_at.eq."2026-12-01T08:00:00Z",id.lt.order-8)',
    );
    expect(builder.limit).toHaveBeenCalledWith(25);
  });

  it('quotes the delivery cursor timestamp when sorting oldest-first', async () => {
    const builder = installBuilder({ data: [] });
    const cursor = { created_at: '2026-12-01T08:00:00+06:00', id: 'order-8' };

    await dashboard.getDeliveryOrdersForQueue('store-1', { cursor, sort: 'oldest' });

    expect(builder.or).toHaveBeenCalledWith(
      'created_at.gt."2026-12-01T08:00:00+06:00",and(created_at.eq."2026-12-01T08:00:00+06:00",id.gt.order-8)',
    );
  });
});

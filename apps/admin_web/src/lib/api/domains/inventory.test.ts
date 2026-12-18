import { beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, from, update, eq, select } = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
}));

vi.mock('@/lib/supabase', () => ({ supabase: { rpc, from } }));

import { inventory } from './inventory';

describe('inventory API', () => {
  beforeEach(() => {
    rpc.mockReset();
    from.mockReset();
    update.mockReset();
    eq.mockReset();
    select.mockReset();
    from.mockReturnValue({ update });
    update.mockReturnValue({ eq });
    eq.mockReturnValue({ select });
    select.mockResolvedValue({ data: [{ id: 'item-1' }], error: null });
  });

  it('checks inventory existence with a one-row paginated request', async () => {
    rpc.mockResolvedValueOnce({ data: [{ id: 'item-1' }], error: null });

    await expect(inventory.hasAny('store-1')).resolves.toBe(true);
    expect(rpc).toHaveBeenCalledWith('get_inventory_list_v2', {
      p_store_id: 'store-1',
      p_limit: 1,
      p_offset: 0,
    });
  });

  it('returns false when the paginated inventory request is empty', async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null });
    await expect(inventory.hasAny('store-1')).resolves.toBe(false);
  });

  it('pages through every active pricing row via the v2 RPC', async () => {
    const page = (count: number, from: number, total: number) =>
      Array.from({ length: count }, (_, i) => ({ id: `item-${from + i}`, total_count: total }));
    rpc
      .mockResolvedValueOnce({ data: page(1000, 0, 1001), error: null })
      .mockResolvedValueOnce({ data: page(1, 1000, 1001), error: null });

    const rows = await inventory.listForPricing('store-1');

    expect(rows).toHaveLength(1001);
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc).toHaveBeenNthCalledWith(1, 'get_inventory_list_v2', {
      p_store_id: 'store-1',
      p_status: 'ALL',
      p_sort_by: 'name',
      p_sort_order: 'asc',
      p_limit: 1000,
      p_offset: 0,
    });
    expect(rpc).toHaveBeenNthCalledWith(2, 'get_inventory_list_v2', {
      p_store_id: 'store-1',
      p_status: 'ALL',
      p_sort_by: 'name',
      p_sort_order: 'asc',
      p_limit: 1000,
      p_offset: 1000,
    });
  });

  it('returns one short page without a second request', async () => {
    rpc.mockResolvedValueOnce({ data: [{ id: 'item-1', total_count: 1 }], error: null });

    await expect(inventory.listForPricing('store-1')).resolves.toEqual([
      { id: 'item-1', total_count: 1 },
    ]);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('rejects truncated coverage instead of returning a partial all-clear', async () => {
    rpc.mockResolvedValueOnce({
      data: [
        { id: 'item-1', total_count: 3 },
        { id: 'item-2', total_count: 3 },
      ],
      error: null,
    });

    await expect(inventory.listForPricing('store-1')).rejects.toThrow(
      'Pricing inventory coverage incomplete: fetched 2 of 3 items',
    );
  });

  it('collects duplicate item names across pages with no row repeated or lost', async () => {
    const rice = (count: number, from: number, total: number) =>
      Array.from({ length: count }, (_, i) => ({
        id: `item-${from + i}`,
        name: 'Rice',
        total_count: total,
      }));
    rpc
      .mockResolvedValueOnce({ data: rice(1000, 0, 1001), error: null })
      .mockResolvedValueOnce({ data: rice(1, 1000, 1001), error: null });

    const rows = await inventory.listForPricing('store-1');

    expect(rows).toHaveLength(1001);
    expect(new Set(rows.map((row) => row.id)).size).toBe(1001);
    expect(rows.at(-1)).toMatchObject({ id: 'item-1000', name: 'Rice' });
  });

  it('rejects overlapping pages that repeat an item id', async () => {
    rpc.mockResolvedValueOnce({
      data: [
        { id: 'item-1', name: 'Rice', total_count: 2 },
        { id: 'item-1', name: 'Rice', total_count: 2 },
      ],
      error: null,
    });

    await expect(inventory.listForPricing('store-1')).rejects.toThrow(
      'Pricing inventory coverage incomplete: duplicate item item-1 across pages',
    );
  });

  it('rejects a repeated id on a later page even when the count matches the total', async () => {
    const firstPage = Array.from({ length: 1000 }, (_, i) => ({
      id: `item-${i}`,
      name: 'Rice',
      total_count: 1001,
    }));
    const secondPage = [{ id: 'item-0', name: 'Rice', total_count: 1001 }];
    rpc
      .mockResolvedValueOnce({ data: firstPage, error: null })
      .mockResolvedValueOnce({ data: secondPage, error: null });

    await expect(inventory.listForPricing('store-1')).rejects.toThrow(
      'Pricing inventory coverage incomplete: duplicate item item-0 across pages',
    );
  });

  it('propagates a pricing page failure', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: new Error('rpc failed') });

    await expect(inventory.listForPricing('store-1')).rejects.toThrow('rpc failed');
  });

  it('sends only supported item fields to the database update', async () => {
    const updates = {
      name: 'Rice',
      last_purchased_date: '2026-11-06',
    } as Parameters<typeof inventory.updateProduct>[2];

    await inventory.updateProduct('tenant-1', 'item-1', updates);

    expect(from).toHaveBeenCalledWith('items');
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Rice', updated_at: expect.any(String) }),
    );
    const [payload] = update.mock.calls[0] as [Record<string, unknown>];
    expect(payload).not.toHaveProperty('last_purchased_date');
  });

  it('rejects updates with no supported fields without writing a timestamp', async () => {
    const updates = { last_purchased_date: '2026-11-06' } as Parameters<typeof inventory.updateProduct>[2];

    await expect(inventory.updateProduct('tenant-1', 'item-1', updates)).rejects.toThrow('No supported product fields provided');
    expect(from).not.toHaveBeenCalled();
  });
});

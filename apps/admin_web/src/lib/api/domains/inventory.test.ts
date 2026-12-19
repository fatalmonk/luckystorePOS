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
import {
  findInventoryItemByScan,
  getInventoryStats,
  matchesInventoryStockFilter,
  sortInventoryItems,
} from '../../../features/inventory/inventoryListState';

function v2Row(
  id: string,
  totalCount: number,
  overrides: Record<string, unknown> = {},
) {
  return {
    id,
    name: `Item ${id}`,
    sku: null,
    barcode: null,
    category_id: null,
    category_name: null,
    image_url: null,
    price: null,
    cost: null,
    mrp: null,
    total_qty: 0,
    reserved_qty: 0,
    available_qty: 0,
    margin_pct: null,
    total_value: null,
    reorder_status: 'OUT_OF_STOCK',
    min_qty: 5,
    last_updated: null,
    total_count: totalCount,
    ...overrides,
  };
}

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
      Array.from({ length: count }, (_, i) => v2Row(`item-${from + i}`, total));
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
    rpc.mockResolvedValueOnce({ data: [v2Row('item-1', 1)], error: null });

    await expect(inventory.listForPricing('store-1')).resolves.toMatchObject([
      { id: 'item-1', current_qty: 0, barcode: undefined, is_active: true },
    ]);
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('maps a representative v2 row without changing inventory page behavior', async () => {
    rpc.mockResolvedValueOnce({
      data: [
        {
          id: 'item-rice',
          name: 'Rice',
          sku: 'RICE-01',
          barcode: '8901234567890',
          category_id: 'category-1',
          category_name: 'Grains',
          image_url: null,
          price: 100,
          cost: 70,
          mrp: 110,
          total_qty: 4,
          reserved_qty: 2,
          available_qty: 2,
          margin_pct: 30,
          total_value: 600,
          reorder_status: 'LOW_STOCK',
          min_qty: 5,
          last_updated: '2026-12-18T11:30:00Z',
          total_count: 1,
        },
      ],
      error: null,
    });

    const rows = await inventory.listForPricing('store-1');

    expect(rows).toEqual([
      expect.objectContaining({
        id: 'item-rice',
        current_qty: 4,
        available_qty: 2,
        reserved_qty: 2,
        reorder_status: 'LOW',
        barcode: '8901234567890',
        last_updated: '2026-12-18T11:30:00Z',
        is_active: true,
      }),
    ]);

    const row = rows[0];
    const outOfStock = { ...row, id: 'item-out', name: 'Tea', current_qty: 0, reorder_status: 'OUT' };
    const items = [row, outOfStock];
    expect(matchesInventoryStockFilter(row, 'all')).toBe(true);
    expect(matchesInventoryStockFilter(row, 'in_stock')).toBe(true);
    expect(matchesInventoryStockFilter(row, 'low')).toBe(true);
    expect(matchesInventoryStockFilter(outOfStock, 'out')).toBe(true);
    expect(matchesInventoryStockFilter(outOfStock, 'in_stock')).toBe(false);
    expect(getInventoryStats(items)).toEqual({
      total: 2,
      lowStock: 1,
      outOfStock: 1,
      totalValue: 400,
      potentialGP: 120,
    });
    expect(sortInventoryItems(items, 'name-asc').map((item) => item.name)).toEqual(['Rice', 'Tea']);
    expect(findInventoryItemByScan(rows, '8901234567890')?.id).toBe('item-rice');
  });

  it('uses physical quantity and each item threshold consistently despite reservations', async () => {
    rpc.mockResolvedValueOnce({
      data: [
        v2Row('item-near-threshold', 2, {
          total_qty: 3,
          reserved_qty: 2,
          available_qty: 1,
          reorder_status: 'LOW_STOCK',
          min_qty: 3,
        }),
        v2Row('item-reserved-low-available', 2, {
          total_qty: 4,
          reserved_qty: 3,
          available_qty: 1,
          reorder_status: 'LOW_STOCK',
          min_qty: 3,
        }),
      ],
      error: null,
    });

    const items = await inventory.listForPricing('store-1');
    const [nearThreshold, reservedLowAvailable] = items;

    expect(nearThreshold).toMatchObject({ current_qty: 3, available_qty: 1, min_qty: 3, reorder_status: 'LOW' });
    expect(reservedLowAvailable).toMatchObject({ current_qty: 4, available_qty: 1, min_qty: 3, reorder_status: 'OK' });
    expect(matchesInventoryStockFilter(nearThreshold, 'low')).toBe(true);
    expect(matchesInventoryStockFilter(reservedLowAvailable, 'low')).toBe(false);
    expect(matchesInventoryStockFilter(reservedLowAvailable, 'in_stock')).toBe(true);
    expect(getInventoryStats(items)).toMatchObject({ lowStock: 1, outOfStock: 0 });
  });

  it('rejects malformed v2 rows instead of asserting an inventory item type', async () => {
    rpc.mockResolvedValueOnce({
      data: [{ id: 'item-1', name: 'Rice', total_qty: 'eight', total_count: 1 }],
      error: null,
    });

    await expect(inventory.listForPricing('store-1')).rejects.toThrow(
      'Pricing inventory row item-1 is invalid: total_qty must be a finite number',
    );
  });

  it('rejects truncated coverage instead of returning a partial all-clear', async () => {
    rpc.mockResolvedValueOnce({
      data: [
        v2Row('item-1', 3),
        v2Row('item-2', 3),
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
        ...v2Row(`item-${from + i}`, total),
        name: 'Rice',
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
        v2Row('item-1', 2, { name: 'Rice' }),
        v2Row('item-1', 2, { name: 'Rice' }),
      ],
      error: null,
    });

    await expect(inventory.listForPricing('store-1')).rejects.toThrow(
      'Pricing inventory coverage incomplete: duplicate item item-1 across pages',
    );
  });

  it('rejects a repeated id on a later page even when the count matches the total', async () => {
    const firstPage = Array.from({ length: 1000 }, (_, i) => ({
      ...v2Row(`item-${i}`, 1001),
      name: 'Rice',
    }));
    const secondPage = [v2Row('item-0', 1001, { name: 'Rice' })];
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

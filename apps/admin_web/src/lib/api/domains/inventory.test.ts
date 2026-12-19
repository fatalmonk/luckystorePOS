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

  it('loads pricing inventory in one snapshot-consistent RPC response', async () => {
    const snapshot = Array.from({ length: 1001 }, (_, i) => v2Row(`item-${i}`, 1001));
    rpc.mockResolvedValueOnce({ data: snapshot, error: null });

    const rows = await inventory.listForPricing('store-1');

    expect(rows).toHaveLength(1001);
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).toHaveBeenCalledWith('get_pricing_inventory_snapshot', {
      p_store_id: 'store-1',
    });
  });

  it('returns an empty snapshot without inventing inventory coverage', async () => {
    rpc.mockResolvedValueOnce({ data: [], error: null });

    await expect(inventory.listForPricing('store-1')).resolves.toEqual([]);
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

  it('excludes unknown or invalid prices and costs from potential gross profit', async () => {
    rpc.mockResolvedValueOnce({
      data: [
        v2Row('known', 5, { price: 100, cost: 60, total_qty: 2 }),
        v2Row('missing-cost', 5, { price: 100, cost: null, total_qty: 3 }),
        v2Row('zero-cost', 5, { price: 100, cost: 0, total_qty: 4 }),
      ],
      error: null,
    });

    const rows = await inventory.listForPricing('store-1');
    expect(getInventoryStats(rows).potentialGP).toBe(80);
    expect(getInventoryStats([...rows, { ...rows[0], id: 'invalid', price: Infinity }]).potentialGP).toBe(80);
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

  it('rejects a malformed snapshot instead of treating it as an empty all-clear', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });

    await expect(inventory.listForPricing('store-1')).rejects.toThrow(
      'Pricing inventory coverage incomplete: snapshot response is not an array',
    );
  });

  it('propagates a pricing snapshot failure', async () => {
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

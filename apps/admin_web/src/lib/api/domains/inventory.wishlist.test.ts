import { beforeEach, describe, expect, it, vi } from 'vitest';

const { from } = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/lib/supabase', () => ({ supabase: { from } }));

import { inventory } from './inventory';

function mockWishlist(draftCount = 50, count: number | null = draftCount, stockRows: { item_id: string; qty: number; reserved: number }[] = []) {
  const drafts = Array.from({ length: draftCount }, (_, n) => ({
    id: `draft-${n + 1}`,
    name: `Draft ${n + 1}`,
    sku: `WL-261221-${String(n + 1).padStart(3, '0')}`,
    barcode: null,
    brand: null,
    category_id: null,
    image_url: null,
    price: null,
    cost: null,
    mrp: null,
    is_active: false,
  }));
  const itemQuery = {
    eq: vi.fn().mockReturnThis(),
    like: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValue({ data: drafts, count, error: null }),
  };
  const stockQuery = {
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockResolvedValue({ data: stockRows, error: null }),
  };
  const itemSelect = vi.fn().mockReturnValue(itemQuery);
  const stockSelect = vi.fn().mockReturnValue(stockQuery);
  from.mockImplementation((table: string) => {
    if (table === 'items') return { select: itemSelect };
    if (table === 'stock_levels') return { select: stockSelect };
    throw new Error(`Unexpected table: ${table}`);
  });
  return { itemQuery, stockQuery, itemSelect, stockSelect, drafts };
}

describe('inventory wishlist drafts', () => {
  beforeEach(() => { from.mockReset(); });

  it('loads all 50 inactive WL drafts with zero effective stock, without writing anything', async () => {
    const { itemQuery, stockQuery, itemSelect, stockSelect } = mockWishlist();
    const result = await inventory.listWishlist('tenant-1', 'store-1');

    expect(result).toHaveLength(50);
    expect(result.every((item) =>
      item.sku?.startsWith('WL-261221-') && item.is_active === false && item.current_qty === 0,
    )).toBe(true);
    expect(itemSelect).toHaveBeenCalledWith(
      'id,name,sku,barcode,brand,category_id,image_url,price,cost,mrp,is_active',
      { count: 'exact' },
    );
    expect(itemQuery.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    expect(itemQuery.eq).toHaveBeenCalledWith('is_active', false);
    expect(itemQuery.like).toHaveBeenCalledWith('sku', 'WL-261221-%');
    expect(itemQuery.range).toHaveBeenCalledWith(0, 999);
    expect(stockSelect).toHaveBeenCalledWith('item_id,qty,reserved');
    expect(stockQuery.eq).toHaveBeenCalledWith('store_id', 'store-1');
    expect(stockQuery.in).toHaveBeenCalledWith('item_id', result.map((item) => item.id));
    expect(from).toHaveBeenCalledTimes(2);
  });

  it('fails closed on a truncated or absent exact count', async () => {
    mockWishlist(50, 51);
    await expect(inventory.listWishlist('tenant-1', 'store-1'))
      .rejects.toThrow('Wishlist inventory coverage incomplete');
    expect(from).toHaveBeenCalledTimes(1);
  });

  it('preserves actual nonzero stock for mismatch reporting instead of inventing zero', async () => {
    mockWishlist(50, 50, [{ item_id: 'draft-1', qty: 3, reserved: 0 }]);
    const result = await inventory.listWishlist('tenant-1', 'store-1');
    expect(result[0].current_qty).toBe(3);
    expect(result.slice(1).every((item) => item.current_qty === 0)).toBe(true);
  });

  function mockDraftUpdate(returnedActive: boolean) {
    const single = vi.fn().mockResolvedValue({
      data: { id: 'draft-1', sku: 'WL-261221-001', is_active: returnedActive }, error: null,
    });
    const select = vi.fn().mockReturnValue({ single });
    const query = {
      eq: vi.fn().mockReturnThis(),
      like: vi.fn().mockReturnThis(),
      select,
    };
    const update = vi.fn().mockReturnValue(query);
    from.mockReturnValue({ update });
    return { update, query, select, single };
  }

  it('updates draft details without activation and scopes the mutation to tenant, inactive prefix and item ID', async () => {
    const { update, query } = mockDraftUpdate(false);
    const changes = {
      name: ' Updated product ', barcode: null, category_id: null,
      image_url: null, price: 150, cost: 100, mrp: 175,
    };
    const result = await inventory.updateWishlistDraft('tenant-1', 'draft-1', changes);
    expect(result.is_active).toBe(false);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Updated product', price: 150, cost: 100, mrp: 175,
      updated_at: expect.any(String),
    }));
    expect(update.mock.calls[0][0]).not.toHaveProperty('sku');
    expect(update.mock.calls[0][0]).not.toHaveProperty('is_active');
    expect(query.eq).toHaveBeenCalledWith('id', 'draft-1');
    expect(query.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    expect(query.eq).toHaveBeenCalledWith('is_active', false);
    expect(query.like).toHaveBeenCalledWith('sku', 'WL-261221-%');
  });

  it('activates exactly one matching existing draft without changing stock or product details', async () => {
    const { update, query } = mockDraftUpdate(true);
    const result = await inventory.activateWishlistDraft('tenant-1', 'draft-1');
    expect(result.is_active).toBe(true);
    expect(update).toHaveBeenCalledWith({
      is_active: true, updated_at: expect.any(String),
    });
    expect(query.eq).toHaveBeenCalledWith('id', 'draft-1');
    expect(query.eq).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    expect(query.eq).toHaveBeenCalledWith('is_active', false);
    expect(query.like).toHaveBeenCalledWith('sku', 'WL-261221-%');
    expect(from).toHaveBeenCalledTimes(1);
  });

  it('rejects malformed draft editing before issuing a write', async () => {
    const { update } = mockDraftUpdate(false);
    await expect(inventory.updateWishlistDraft('tenant-1', 'draft-1', {
      name: ' ', barcode: null, category_id: null, image_url: null,
      price: 10, cost: null, mrp: null,
    })).rejects.toThrow('Product name is required');
    expect(update).not.toHaveBeenCalled();
  });

  it('does not claim successful activation without an activated row read-back', async () => {
    mockDraftUpdate(false);
    await expect(inventory.activateWishlistDraft('tenant-1', 'draft-1'))
      .rejects.toThrow('Wishlist activation could not be verified');
  });
});

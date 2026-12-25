import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  from: vi.fn(), rpc: vi.fn(), select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn(),
}));
vi.mock('@/lib/supabase', () => ({ supabase: { from: mocks.from, rpc: mocks.rpc } }));
import { fetchInventoryBrands, fetchInventoryCompetitorPrices, summarizeInventoryCompetitorPrices } from './inventoryTableMetadata';

const observation = (overrides = {}) => ({
  item_id: 'item-1', competitor_key: 'shwapno', competitor_name: 'Shwapno',
  competitor_price: 100, observed_at: '2026-12-25T00:00:00Z', status: 'fresh',
  source: 'scraper', matcher_version: 'safe-v2:VERIFIED:attribute-exact', is_override_active: false,
  ...overrides,
});
describe('Inventory table metadata', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const query = { select: mocks.select, eq: mocks.eq, order: mocks.order, range: mocks.range };
    mocks.from.mockReturnValue(query);
    mocks.rpc.mockReturnValue(query);
    mocks.select.mockReturnValue(query);
    mocks.eq.mockReturnValue(query);
    mocks.order.mockReturnValue(query);
  });
  it('paginates tenant-scoped brands without inferring missing brands', async () => {
    mocks.range.mockResolvedValueOnce({ data: Array.from({length:500}, (_,i) => ({id: String(i), brand: ' Brand '})), count: 501 })
      .mockResolvedValueOnce({ data: [{id:'500', brand: null}], count: 501 });
    const brands = await fetchInventoryBrands('tenant-a');
    expect(mocks.eq).toHaveBeenCalledWith('tenant_id', 'tenant-a');
    expect(mocks.eq).toHaveBeenCalledWith('is_active', true);
    expect(mocks.range.mock.calls).toEqual([[0,499],[500,999]]);
    expect(brands.size).toBe(501);
    expect(brands.get('0')).toBe('Brand');
    expect(brands.get('500')).toBeNull();
  });
  it('fails closed if coverage is incomplete', async () => {
    mocks.range.mockResolvedValueOnce({ data: [{id:'1', brand: null}], count: 2 });
    await expect(fetchInventoryBrands('tenant-a')).rejects.toThrow('Incomplete brand coverage');
  });
  it('uses one store-scoped effective-price query and rejects invalid matches', async () => {
    mocks.range.mockResolvedValueOnce({ data: [
      observation(), observation({ competitor_key:'other', competitor_price: 70, status:'stale'}),
      observation({ competitor_key:'unverified', competitor_price: 20, matcher_version:'safe-v2:PROBABLE:name'}),
      observation({ item_id:'item-2', competitor_price:130, status:'stale' }),
    ], count:4 });
    const result = await fetchInventoryCompetitorPrices('store-a');
    expect(mocks.rpc).toHaveBeenCalledWith('get_effective_competitor_prices',
      {p_store_id:'store-a',p_item_id:null},{count:'exact'});
    expect(result.get('item-1')?.competitor_price).toBe(100);
    expect(result.get('item-2')?.status).toBe('stale');
    expect(result.get('unmatched')).toBeUndefined();
  });
  it('picks lowest fresh/manual value with deterministic tie breaks; never uses zero', () => {
    const result = summarizeInventoryCompetitorPrices([
      observation({competitor_key:'a', competitor_price:75, status:'manual', source:'manual', is_override_active:true}),
      observation({competitor_key:'b', competitor_price:75}),
      observation({competitor_key:'c', competitor_price:60, status:'stale'}),
      observation({competitor_key:'d', competitor_price:0}),
      observation({item_id:'item-2', competitor_price:-1}),
    ]);
    expect(result.get('item-1')?.competitor_key).toBe('a');
    expect(result.get('item-2')).toBeUndefined();
  });
  it('rejects incomplete effective price data instead of showing false missing values', async () => {
    mocks.range.mockResolvedValueOnce({ data:[observation()], count: 2 });
    await expect(fetchInventoryCompetitorPrices('store-a')).rejects.toThrow('Incomplete competitor price coverage');
  });
});

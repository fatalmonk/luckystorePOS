import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient } from '@supabase/supabase-js';

const mocks = vi.hoisted(() => ({
  from: vi.fn(), rpc: vi.fn(), select: vi.fn(), eq: vi.fn(), in: vi.fn(), order: vi.fn(), range: vi.fn(), limit: vi.fn(), gt: vi.fn(), or: vi.fn(),
}));
vi.mock('@/lib/supabase', () => ({ supabase: { from: mocks.from, rpc: mocks.rpc } }));
import { fetchInventoryBrands, fetchInventoryCompetitorPrices, fetchWishlistCompetitorPrices, summarizeInventoryCompetitorPrices, type WishlistCompetitorItem } from './inventoryTableMetadata';

const observation = (overrides = {}) => ({
  item_id: 'item-1', competitor_key: 'shwapno', competitor_name: 'Shwapno',
  competitor_price: 100, observed_at: '2026-12-25T00:00:00Z', status: 'fresh',
  source: 'scraper', matcher_version: 'safe-v2:VERIFIED:attribute-exact', is_override_active: false,
  competitor_product_url: 'https://shwapno.com/product/item-1',
  ...overrides,
});
describe('Inventory table metadata', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const query = { select: mocks.select, eq: mocks.eq, in: mocks.in, order: mocks.order, range: mocks.range, limit: mocks.limit, gt: mocks.gt, or: mocks.or };
    mocks.from.mockReturnValue(query);
    mocks.rpc.mockReturnValue(query);
    mocks.select.mockReturnValue(query);
    mocks.eq.mockReturnValue(query);
    mocks.in.mockReturnValue(query);
    mocks.order.mockReturnValue(query);
    mocks.gt.mockReturnValue(query);
    mocks.or.mockReturnValue(query);
  });
  it('paginates tenant-scoped brands without inferring missing brands', async () => {
    mocks.limit.mockResolvedValueOnce({ data: Array.from({length:500}, (_,i) => ({id: String(i).padStart(4, '0'), brand: ' Brand '})), count: 501 })
      .mockResolvedValueOnce({ data: [{id:'0500', brand: null}], count: 1 });
    const brands = await fetchInventoryBrands('tenant-a');
    expect(mocks.eq).toHaveBeenCalledWith('tenant_id', 'tenant-a');
    expect(mocks.eq).toHaveBeenCalledWith('is_active', true);
    expect(mocks.limit.mock.calls).toEqual([[500],[500]]);
    expect(mocks.gt).toHaveBeenCalledWith('id', '0499');
    expect(mocks.range).not.toHaveBeenCalled();
    expect(brands.size).toBe(501);
    expect(brands.get('0000')).toBe('Brand');
    expect(brands.get('0500')).toBeNull();
  });
  it('fails closed if coverage is incomplete', async () => {
    mocks.limit.mockResolvedValueOnce({ data: [{id:'1', brand: null}], count: 2 });
    await expect(fetchInventoryBrands('tenant-a')).rejects.toThrow('Incomplete brand coverage');
  });
  it('uses one store-scoped effective-price query and rejects invalid matches', async () => {
    mocks.limit.mockResolvedValueOnce({ data: [
      observation(), observation({ competitor_key:'other', competitor_price: 70, status:'stale'}),
      observation({ competitor_key:'unverified', competitor_price: 20, matcher_version:'safe-v2:PROBABLE:name'}),
      observation({ item_id:'item-2', competitor_price:130, status:'stale' }),
    ], count:4 });
    const result = await fetchInventoryCompetitorPrices('store-a');
    expect(mocks.rpc).toHaveBeenCalledWith('get_effective_competitor_prices',
      {p_store_id:'store-a',p_item_id:null},{count:'exact'});
    expect(result.get('item-1')?.competitor_price).toBe(100);
    expect(result.get('item-1')?.competitor_product_url).toBe('https://shwapno.com/product/item-1');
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
  it('must not silently omit a retained brand after a same-count delete/add shifts the next page', async () => {
    const first = Array.from({ length: 500 }, (_, i) => ({ id: String(i).padStart(4, '0'), brand: 'Old' }));
    // Initial 501 rows: 0000..0500. Delete 0000, add 0501 before page two.
    // Keyset reads both 0500 and 0501, so suffix count changes from 1 to 2.
    mocks.limit.mockResolvedValueOnce({ data: first, count: 501 })
      .mockResolvedValueOnce({ data: [{ id: '0500', brand: 'Old' }, { id: '0501', brand: 'New' }], count: 2 });
    await expect(fetchInventoryBrands('tenant-a')).rejects.toThrow('Incomplete brand coverage');
    expect(mocks.gt).toHaveBeenCalledWith('id', '0499');
    expect(mocks.range).not.toHaveBeenCalled();
  });
  it('must not silently omit a retained competitor price after a same-count delete/add shifts the next page', async () => {
    const first = Array.from({ length: 500 }, (_, i) => observation({ item_id: String(i).padStart(4, '0') }));
    mocks.limit.mockResolvedValueOnce({ data: first, count: 501 })
      .mockResolvedValueOnce({ data: [observation({ item_id: '0500' }), observation({ item_id: '0501' })], count: 2 });
    await expect(fetchInventoryCompetitorPrices('store-a')).rejects.toThrow('Incomplete competitor price coverage');
    expect(mocks.or).toHaveBeenCalledWith('item_id.gt."0499",and(item_id.eq."0499",competitor_key.gt."shwapno")');
    expect(mocks.range).not.toHaveBeenCalled();
  });
  it('preserves the remaining competitor for an item when the page splits its observations', async () => {
    const first = Array.from({ length: 499 }, (_, i) => observation({ item_id: String(i).padStart(4,'0') }));
    first.push(observation({ item_id: '0499', competitor_key: 'market-a', competitor_price: 110 }));
    mocks.limit.mockResolvedValueOnce({ data: first, count: 502 })
      .mockResolvedValueOnce({ data: [
        observation({ item_id: '0499', competitor_key: 'market-b', competitor_price: 80 }),
        observation({ item_id: '0500', competitor_price: 95 }),
      ], count: 2 });
    const result = await fetchInventoryCompetitorPrices('store-a');
    expect(result.get('0499')?.competitor_price).toBe(80);
    expect(result.get('0500')?.competitor_price).toBe(95);
    expect(mocks.or).toHaveBeenCalledWith('item_id.gt."0499",and(item_id.eq."0499",competitor_key.gt."market-a")');
    expect(mocks.limit.mock.calls).toEqual([[500],[500]]);
  });
  it('safely quotes a composite cursor containing PostgREST punctuation', async () => {
    const first = Array.from({ length: 499 }, (_, i) => observation({ item_id: String(i).padStart(4,'0') }));
    first.push(observation({ item_id: '0499', competitor_key: 'a,("x")\\b' }));
    mocks.limit.mockResolvedValueOnce({ data: first, count: 501 })
      .mockResolvedValueOnce({ data: [observation({ item_id: '0500' })], count: 1 });
    await fetchInventoryCompetitorPrices('store-a');
    expect(mocks.or).toHaveBeenCalledWith('item_id.gt."0499",and(item_id.eq."0499",competitor_key.gt."a,(\\"x\\")\\\\b")');
  });
  it('rejects duplicate rows if a server does not actually apply the cursor', async () => {
    const first = Array.from({ length: 500 }, (_, i) => ({ id: String(i).padStart(4, '0'), brand: 'Old' }));
    mocks.limit.mockResolvedValueOnce({ data: first, count: 501 })
      .mockResolvedValueOnce({ data: [first[499]], count: 1 });
    await expect(fetchInventoryBrands('tenant-a')).rejects.toThrow('Duplicate or invalid catalog item');
  });
  it('reads an empty result and rejects a short/truncated page instead of treating it as complete', async () => {
    mocks.limit.mockResolvedValueOnce({ data: [], count: 0 });
    await expect(fetchInventoryBrands('tenant-a')).resolves.toEqual(new Map());
    mocks.limit.mockResolvedValueOnce({ data: [], count: 1 });
    await expect(fetchInventoryCompetitorPrices('store-a')).rejects.toThrow('Incomplete competitor price coverage');
  });
  it('serializes actual SDK keyset requests without an offset and preserves compound cursor grammar', async () => {
    const first = Array.from({ length: 499 }, (_, i) => observation({ item_id: String(i).padStart(4, '0') }));
    first.push(observation({ item_id: '0499', competitor_key: 'shop,(a)' }));
    const urls: URL[] = [];
    const fetch = vi.fn(async (input: URL | Request | string) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
      urls.push(url);
      const data = urls.length === 1 ? first : [observation({ item_id: '0499', competitor_key: 'shop-z', competitor_price: 75 })];
      return new Response(JSON.stringify(data), { status: 200,
        headers: { 'content-type': 'application/json', 'content-range': urls.length === 1 ? '0-499/501' : '0-0/1' },
      });
    });
    const client = createClient('https://fixture.invalid', 'fixture-not-a-credential', {
      global: { fetch }, auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
    mocks.rpc.mockImplementation(client.rpc.bind(client));
    const result = await fetchInventoryCompetitorPrices('store-a');
    expect(result.get('0499')?.competitor_price).toBe(75);
    expect(urls).toHaveLength(2);
    expect(urls.every(u => u.origin === 'https://fixture.invalid' && u.searchParams.get('limit') === '500' && !u.searchParams.has('offset'))).toBe(true);
    expect(urls[1].searchParams.get('or')).toBe('(item_id.gt."0499",and(item_id.eq."0499",competitor_key.gt."shop,(a)"))');
    expect(urls[1].searchParams.get('order')).toBe('item_id.asc,competitor_key.asc');
  });
  const wishlistItem = (id: string, overrides: Partial<WishlistCompetitorItem> = {}): WishlistCompetitorItem => ({
    id,
    name: `Draft ${id.replace('draft-', '')}`,
    brand: null,
    barcode: null,
    ...overrides,
  });
  const linkedRow = (overrides: Record<string, unknown> = {}) => {
    const itemId = typeof overrides.item_id === 'string' ? overrides.item_id : 'draft-1';
    const competitorKey = typeof overrides.competitor_key === 'string' ? overrides.competitor_key : 'shwapno';
    return {
      id: `${itemId}:${competitorKey}`,
      item_id: itemId,
      competitor_key: competitorKey,
      competitor_name: 'Shwapno',
      competitor_price: 100,
      scraped_at: '2026-12-25T00:00:00Z',
      source: 'scraper',
      is_override_active: false,
      matcher_version: 'safe-v2:VERIFIED:user-confirmed',
      scrape_status: 'success',
      product_name: `Draft ${itemId.replace('draft-', '')}`,
      raw_data: {},
      competitor_product_url: `https://khulshimart.com/product/${itemId}/${competitorKey}`,
      ...overrides,
    };
  };

  it('fetches verified linked competitor prices for Wishlist drafts without requiring our_price', async () => {
    const now = Date.parse('2026-12-26T00:00:00Z');
    mocks.limit.mockResolvedValueOnce({ data: [
      linkedRow({ competitor_key: 'fresh', competitor_price: 120 }),
      linkedRow({ competitor_key: 'stale-low', competitor_price: 90, scraped_at: '2026-12-10T00:00:00Z' }),
      linkedRow({ competitor_key: 'unverified', competitor_price: 20, matcher_version: 'safe-v2:PROBABLE:name' }),
      linkedRow({ item_id: 'draft-2', competitor_key: 'manual', source: 'manual', is_override_active: true, competitor_price: 80 }),
      linkedRow({ item_id: 'draft-3', competitor_key: 'too-old', scraped_at: '2026-10-01T00:00:00Z' }),
      linkedRow({ item_id: 'draft-4', competitor_key: 'stale-only', competitor_price: 70, scraped_at: '2026-12-10T00:00:00Z' }),
    ], error: null, count: 6 });

    const result = await fetchWishlistCompetitorPrices('store-a', [
      wishlistItem('draft-1'), wishlistItem('draft-1'), wishlistItem('draft-2'),
      wishlistItem('draft-3'), wishlistItem('draft-4'),
    ], now);

    expect(mocks.from).toHaveBeenCalledWith('competitor_prices');
    expect(mocks.eq).toHaveBeenCalledWith('store_id', 'store-a');
    expect(mocks.in).toHaveBeenCalledWith('item_id', ['draft-1', 'draft-2', 'draft-3', 'draft-4']);
    expect(mocks.gt).toHaveBeenCalledWith('competitor_price', 0);
    expect(mocks.gt).not.toHaveBeenCalledWith('our_price', expect.anything());
    expect(mocks.limit).toHaveBeenCalledWith(500);
    expect(mocks.range).not.toHaveBeenCalled();
    expect(mocks.select.mock.calls[0][0]).toContain('product_name');
    expect(mocks.select.mock.calls[0][0]).toContain('raw_data');
    expect(mocks.select.mock.calls[0][0]).toContain('competitor_product_url');
    expect(result.get('draft-1')?.competitor_price).toBe(120);
    expect(result.get('draft-1')?.competitor_product_url).toBe('https://khulshimart.com/product/draft-1/fresh');
    expect(result.get('draft-1')?.status).toBe('fresh');
    expect(result.get('draft-2')?.competitor_price).toBe(80);
    expect(result.get('draft-2')?.status).toBe('manual');
    expect(result.get('draft-3')).toBeUndefined();
    expect(result.get('draft-4')?.competitor_price).toBe(70);
    expect(result.get('draft-4')?.status).toBe('stale');
  });

  it('rechecks the current Wishlist item before accepting a persisted VERIFIED link', async () => {
    const now = Date.parse('2026-12-26T00:00:00Z');
    const baseItem = wishlistItem('draft-1', { name: 'Watsons Hand Wash 500 ML', brand: 'Watsons' });
    const baseRow = () => linkedRow({
      competitor_name: 'Khulshi Mart',
      competitor_key: 'khulshi-mart',
      competitor_price: 1145,
      product_name: 'Watsons Hand Wash 500 ML',
      raw_data: { brand: 'Watsons' },
    });
    const cases: Array<[WishlistCompetitorItem, Record<string, unknown>]> = [
      [{ ...baseItem, name: 'Watsons Hand Wash 1000 ML' }, baseRow()],
      [{ ...baseItem, barcode: '4006381333931' }, linkedRow({
        competitor_price: 1145,
        product_name: 'Watsons Hand Wash 500 ML',
        raw_data: { brand: 'Watsons', barcode: '4006381333948' },
      })],
      [
        { ...baseItem, name: 'Watsons Hand Wash 500 ML Lemon' },
        linkedRow({
          competitor_price: 1145,
          product_name: 'Watsons Hand Wash 500 ML Mint',
          raw_data: { brand: 'Watsons' },
        }),
      ],
      [baseItem, linkedRow({
        source: 'manual',
        is_override_active: true,
        scrape_status: null,
        competitor_price: 1145,
        product_name: 'Watsons Hand Wash 1000 ML',
        raw_data: { brand: 'Watsons' },
      })],
    ];

    for (const [item, row] of cases) {
      mocks.limit.mockResolvedValueOnce({ data: [row], error: null, count: 1 });
      const result = await fetchWishlistCompetitorPrices('store-a', [item], now);
      expect(result.size).toBe(0);
    }
  });

  it('ranks newest effective observation per competitor before choosing the cheapest', async () => {
    const now = Date.parse('2026-12-26T00:00:00Z');
    mocks.limit.mockResolvedValueOnce({ data: [
      linkedRow({
        id: 'older-cheaper', competitor_price: 90, scraped_at: '2026-12-20T00:00:00Z',
        competitor_product_url: 'https://khulshimart.com/product/older',
      }),
      linkedRow({
        id: 'newer-higher', competitor_price: 120, scraped_at: '2026-12-25T00:00:00Z',
        competitor_product_url: 'https://khulshimart.com/product/newer',
      }),
    ], error: null, count: 2 });

    const result = await fetchWishlistCompetitorPrices('store-a', [wishlistItem('draft-1')], now);
    expect(result.get('draft-1')?.competitor_price).toBe(120);
    expect(result.get('draft-1')?.competitor_product_url).toBe('https://khulshimart.com/product/newer');
  });

  it('ranks an active manual override ahead of a newer scraper observation for the same competitor', async () => {
    const now = Date.parse('2026-12-26T00:00:00Z');
    mocks.limit.mockResolvedValueOnce({ data: [
      linkedRow({
        id: 'manual', source: 'manual', is_override_active: true, scrape_status: null,
        matcher_version: 'safe-v2:PROBABLE:manual', competitor_price: 95,
        scraped_at: '2026-12-24T00:00:00Z',
        competitor_product_url: 'https://khulshimart.com/product/manual',
      }),
      linkedRow({
        id: 'scraper', competitor_price: 80, scraped_at: '2026-12-25T00:00:00Z',
        competitor_product_url: 'https://khulshimart.com/product/scraper',
      }),
    ], error: null, count: 2 });

    const result = await fetchWishlistCompetitorPrices('store-a', [wishlistItem('draft-1')], now);
    expect(result.get('draft-1')?.competitor_price).toBe(95);
    expect(result.get('draft-1')?.status).toBe('manual');
    expect(result.get('draft-1')?.competitor_product_url).toBe('https://khulshimart.com/product/manual');
  });

  it('chunks large Wishlist item lists and verifies each chunk count', async () => {
    const now = Date.parse('2026-12-26T00:00:00Z');
    const ids = Array.from({ length: 101 }, (_, n) => `draft-${n + 1}`);
    const items = ids.map((id) => wishlistItem(id));
    const chunkRow = (item_id: string) => linkedRow({ id: `row-${item_id}`, item_id, competitor_key: 'shwapno' });
    mocks.limit.mockResolvedValueOnce({ data: ids.slice(0, 100).map(chunkRow), error: null, count: 100 })
      .mockResolvedValueOnce({ data: [chunkRow(ids[100])], error: null, count: 1 });

    const result = await fetchWishlistCompetitorPrices('store-a', items, now);

    expect(mocks.in.mock.calls).toEqual([
      ['item_id', ids.slice(0, 100)],
      ['item_id', ids.slice(100)],
    ]);
    expect(mocks.limit.mock.calls).toEqual([[500], [500]]);
    expect(result.size).toBe(101);
  });

  it('fails closed when Wishlist competitor price coverage count does not match the page', async () => {
    const now = Date.parse('2026-12-26T00:00:00Z');
    mocks.limit.mockResolvedValueOnce({ data: [linkedRow({ id: 'row-1' })], error: null, count: 2 });
    await expect(fetchWishlistCompetitorPrices('store-a', [wishlistItem('draft-1')], now))
      .rejects.toThrow('Incomplete wishlist competitor price coverage');
  });

  it('returns no Wishlist competitor prices without querying when there are no drafts', async () => {
    await expect(fetchWishlistCompetitorPrices('store-a', [])).resolves.toEqual(new Map());
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('rejects incomplete Wishlist competitor price pages instead of reporting false missing values', async () => {
    mocks.limit.mockResolvedValueOnce({ data: null, error: null, count: null });
    await expect(fetchWishlistCompetitorPrices('store-a', [wishlistItem('draft-1')]))
      .rejects.toThrow('Incomplete wishlist competitor price coverage');
  });

  it('rejects incomplete effective price data instead of showing false missing values', async () => {
    mocks.limit.mockResolvedValueOnce({ data:[observation()], count: 2 });
    await expect(fetchInventoryCompetitorPrices('store-a')).rejects.toThrow('Incomplete competitor price coverage');
  });
});

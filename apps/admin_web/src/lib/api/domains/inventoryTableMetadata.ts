import { supabase } from '@/lib/supabase';
import { classifyCompetitorProductMatch, resolveProductMatchStatus } from './productMatching';

export type WishlistCompetitorItem = {
  id: string;
  name: string;
  brand?: string | null;
  barcode?: string | null;
};

export type InventoryCompetitorPrice = {
  item_id: string;
  competitor_key: string;
  competitor_name: string;
  competitor_price: number;
  observed_at: string;
  status: 'fresh' | 'stale' | 'manual';
  competitor_product_url?: string | null;
};

type EffectiveRow = Omit<InventoryCompetitorPrice, 'status'> & {
  status: string;
  source: string;
  matcher_version: string;
  is_override_active: boolean;
};

const PAGE_SIZE = 500;
const DAY_MS = 86_400_000;
const WISHLIST_ITEM_CHUNK_SIZE = 100;

type WishlistCompetitorRow = {
  id: string | null;
  item_id: string | null;
  competitor_key: string | null;
  competitor_name: string | null;
  competitor_price: number | null;
  scraped_at: string | null;
  source: string | null;
  is_override_active: boolean | null;
  matcher_version: string | null;
  scrape_status: string | null;
  product_name: string | null;
  raw_data: unknown;
  competitor_product_url: string | null;
};

type WishlistCandidate = {
  row: EffectiveRow;
  id: string;
  sourceRank: 0 | 1;
  observedMs: number;
};

// Prefer usable fresh/manual prices, then the lowest within that set.
// If only stale observations exist, display the lowest with an explicit stale label.
export function summarizeInventoryCompetitorPrices(rows: EffectiveRow[]) {
  const byItem = new Map<string, InventoryCompetitorPrice>();
  for (const row of rows) {
    if (!row.item_id || !row.competitor_key || !row.competitor_name ||
        !Number.isFinite(row.competitor_price) || row.competitor_price <= 0 ||
        !Number.isFinite(Date.parse(row.observed_at)) ||
        !['fresh', 'manual', 'stale'].includes(row.status) ||
        (row.source !== 'manual' && row.source !== 'scraper') ||
        resolveProductMatchStatus(row.matcher_version, null, row.item_id,
          row.source, row.is_override_active) !== 'VERIFIED') continue;
    const observation: InventoryCompetitorPrice = {
      item_id: row.item_id, competitor_key: row.competitor_key,
      competitor_name: row.competitor_name, competitor_price: row.competitor_price,
      observed_at: row.observed_at, status: row.status as InventoryCompetitorPrice['status'],
      competitor_product_url: typeof row.competitor_product_url === 'string' ? row.competitor_product_url : null,
    };
    const existing = byItem.get(row.item_id);
    if (!existing ||
        (existing.status === 'stale' && observation.status !== 'stale') ||
        ((existing.status === 'stale') === (observation.status === 'stale') &&
          (observation.competitor_price < existing.competitor_price ||
            (observation.competitor_price === existing.competitor_price &&
              observation.competitor_key < existing.competitor_key)))) {
      byItem.set(row.item_id, observation);
    }
  }
  return byItem;
}

// For each cursor-filtered suffix, exact count must equal the prior
// page's remaining count. A changed suffix aborts the fetch (React Query can
// retry); never publish a partial map. Keysets avoid offset shift when rows
// before the cursor change. This is not a cross-request MVCC snapshot.
function remainingAfterPage(count: number | null, length: number, expected: number | null, error: string) {
  if (count === null || !Number.isSafeInteger(count) || count < 0 ||
      (expected !== null && expected !== count) ||
      length !== Math.min(count, PAGE_SIZE)) throw new Error(error);
  return count - length;
}

// Supabase .or accepts raw PostgREST grammar. Quote and escape DB-returned
// cursor literals, including reserved punctuation in competitor keys.
function cursorLiteral(value: string) {
  return '"' + value.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
}

// The inventory snapshot does not project brand. Read only the two catalog fields,
// scoped to the current tenant, in stable primary-key order (not one query per row).
export async function fetchInventoryBrands(tenantId: string) {
  if (!tenantId) throw new Error('Tenant context required');
  const brands = new Map<string, string | null>();
  let expected: number | null = null;
  let cursor: string | null = null;
  for (;;) {
    let query = supabase.from('items')
      .select('id,brand', { count: 'exact' }).eq('tenant_id', tenantId)
      .eq('is_active', true);
    if (cursor !== null) query = query.gt('id', cursor);
    const { data, error, count } = await query.order('id', { ascending: true }).limit(PAGE_SIZE);
    if (error) throw error;
    if (!data) throw new Error('Incomplete brand coverage');
    expected = remainingAfterPage(count, data.length, expected, 'Incomplete brand coverage');
    for (const row of data) {
      if (!row.id || brands.has(row.id)) throw new Error('Duplicate or invalid catalog item in brand lookup');
      brands.set(row.id, row.brand?.trim() || null);
    }
    if (expected === 0) return brands;
    cursor = data[data.length - 1].id;
  }
}

function rawDataText(rawData: unknown, field: 'brand' | 'barcode'): string | null {
  if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) return null;
  const value = (rawData as Record<string, unknown>)[field];
  if (value === null || value === undefined) return null;
  return typeof value === 'string' ? value : JSON.stringify(value);
}

function hasPreferredWishlistRank(candidate: WishlistCandidate, current: WishlistCandidate): boolean {
  if (candidate.sourceRank !== current.sourceRank) return candidate.sourceRank < current.sourceRank;
  if (candidate.observedMs !== current.observedMs) return candidate.observedMs > current.observedMs;
  return candidate.id > current.id;
}

// Inactive Wishlist drafts usually have price 0, so get_effective_competitor_prices
// intentionally excludes them via its our_price > 0 comparison guard. Read only
// store/item-scoped verified observations for these drafts, applying the same
// current-item conflict validation, manual/freshness eligibility, and effective-row
// ranking (manual override, newest scraped_at, newest id) as that RPC before summarizing.
export async function fetchWishlistCompetitorPrices(
  storeId: string,
  items: WishlistCompetitorItem[],
  now: number = Date.now(),
): Promise<Map<string, InventoryCompetitorPrice>> {
  if (!storeId) throw new Error('Store context required');
  const itemsById = new Map<string, WishlistCompetitorItem>();
  for (const item of items) {
    if (!item?.id) continue;
    const existing = itemsById.get(item.id);
    if (existing && (existing.name !== item.name ||
        (existing.brand ?? null) !== (item.brand ?? null) ||
        (existing.barcode ?? null) !== (item.barcode ?? null))) {
      throw new Error('Conflicting duplicate wishlist item');
    }
    itemsById.set(item.id, item);
  }
  const ids = [...itemsById.keys()];
  if (ids.length === 0) return new Map();

  const candidates = new Map<string, WishlistCandidate>();
  const seen = new Set<string>();
  const freshCutoff = now - 8 * DAY_MS;
  const recentCutoff = now - 30 * DAY_MS;

  for (let offset = 0; offset < ids.length; offset += WISHLIST_ITEM_CHUNK_SIZE) {
    const chunk = ids.slice(offset, offset + WISHLIST_ITEM_CHUNK_SIZE);
    let expected: number | null = null;
    let cursor: string | null = null;
    for (;;) {
      let query = supabase
        .from('competitor_prices')
        .select('id,item_id,competitor_key,competitor_name,competitor_price,scraped_at,source,is_override_active,matcher_version,scrape_status,product_name,raw_data,competitor_product_url', { count: 'exact' })
        .eq('store_id', storeId)
        .in('item_id', chunk)
        .gt('competitor_price', 0);
      if (cursor !== null) query = query.gt('id', cursor);
      const { data, error, count } = await query
        .order('id', { ascending: true })
        .limit(PAGE_SIZE);
      if (error) throw error;
      if (!data) throw new Error('Incomplete wishlist competitor price coverage');
      expected = remainingAfterPage(count, data.length, expected, 'Incomplete wishlist competitor price coverage');

      const page = data as unknown as WishlistCompetitorRow[];
      for (const row of page) {
        if (!row.id || seen.has(row.id)) {
          throw new Error('Duplicate or invalid wishlist competitor price row');
        }
        seen.add(row.id);
        if (!row.item_id || !row.competitor_key || !row.competitor_name ||
            typeof row.competitor_price !== 'number' || !Number.isFinite(row.competitor_price) ||
            row.competitor_price <= 0 || !row.scraped_at ||
            (row.source !== 'manual' && row.source !== 'scraper')) continue;

        const observed = Date.parse(row.scraped_at);
        if (!Number.isFinite(observed)) continue;
        const manual = row.source === 'manual' && row.is_override_active === true;
        const scraped = row.source === 'scraper' && row.scrape_status === 'success' &&
          observed > recentCutoff;
        if (!manual && !scraped) continue;

        if (resolveProductMatchStatus(row.matcher_version, null, row.item_id,
          row.source, row.is_override_active === true) !== 'VERIFIED') continue;

        const item = itemsById.get(row.item_id);
        if (!item) continue;
        const currentMatch = classifyCompetitorProductMatch(
          {
            name: row.product_name ?? '',
            brand: rawDataText(row.raw_data, 'brand'),
            barcode: rawDataText(row.raw_data, 'barcode'),
          },
          {
            name: item.name,
            brand: item.brand ?? null,
            barcode: item.barcode ?? null,
          },
          { previouslyVerified: true },
        );
        if (currentMatch.status !== 'VERIFIED') continue;

        const candidate: WishlistCandidate = {
          id: row.id,
          sourceRank: manual ? 0 : 1,
          observedMs: observed,
          row: {
            item_id: row.item_id,
            competitor_key: row.competitor_key,
            competitor_name: row.competitor_name,
            competitor_price: row.competitor_price,
            observed_at: row.scraped_at,
            status: manual ? 'manual' : observed > freshCutoff ? 'fresh' : 'stale',
            source: row.source,
            matcher_version: row.matcher_version ?? '',
            is_override_active: row.is_override_active === true,
            competitor_product_url: row.competitor_product_url,
          },
        };
        const key = JSON.stringify([row.item_id, row.competitor_key]);
        const existing = candidates.get(key);
        if (!existing || hasPreferredWishlistRank(candidate, existing)) {
          candidates.set(key, candidate);
        }
      }
      if (expected === 0) break;
      const nextCursor = page[page.length - 1]?.id;
      if (!nextCursor) throw new Error('Incomplete wishlist competitor price coverage');
      cursor = nextCursor;
    }
  }

  return summarizeInventoryCompetitorPrices([...candidates.values()].map((candidate) => candidate.row));
}

// RPC applies store authorization, verified identity, effective override and freshness
// rules. Null item ID is its documented all-items path. The unique pair
// (item_id, competitor_key) is the cursor, so even competitors for a single
// item split across a page boundary remain reachable.
export async function fetchInventoryCompetitorPrices(storeId: string) {
  if (!storeId) throw new Error('Store context required');
  const rows: EffectiveRow[] = [];
  const keys = new Set<string>();
  let expected: number | null = null;
  let cursor: Pick<EffectiveRow, 'item_id' | 'competitor_key'> | null = null;
  for (;;) {
    let query = supabase.rpc('get_effective_competitor_prices',
      { p_store_id: storeId, p_item_id: null }, { count: 'exact' });
    if (cursor !== null) {
      const item = cursorLiteral(cursor.item_id);
      const competitor = cursorLiteral(cursor.competitor_key);
      query = query.or(`item_id.gt.${item},and(item_id.eq.${item},competitor_key.gt.${competitor})`);
    }
    const { data, error, count } = await query.order('item_id', { ascending: true })
      .order('competitor_key', { ascending: true }).limit(PAGE_SIZE);
    if (error) throw error;
    if (!data) throw new Error('Incomplete competitor price coverage');
    expected = remainingAfterPage(count, data.length, expected, 'Incomplete competitor price coverage');
    for (const row of data) {
      if (!row.item_id || typeof row.competitor_key !== 'string') throw new Error('Invalid effective competitor price key');
      const key = JSON.stringify([row.item_id, row.competitor_key]);
      if (keys.has(key)) throw new Error('Duplicate effective competitor price');
      keys.add(key);
      rows.push(row);
    }
    if (expected === 0) return summarizeInventoryCompetitorPrices(rows);
    cursor = data[data.length - 1];
  }
}

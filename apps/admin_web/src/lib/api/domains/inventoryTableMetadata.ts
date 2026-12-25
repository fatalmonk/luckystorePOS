import { supabase } from '@/lib/supabase';
import { resolveProductMatchStatus } from './productMatching';

export type InventoryCompetitorPrice = {
  item_id: string;
  competitor_key: string;
  competitor_name: string;
  competitor_price: number;
  observed_at: string;
  status: 'fresh' | 'stale' | 'manual';
};

type EffectiveRow = Omit<InventoryCompetitorPrice, 'status'> & {
  status: string;
  source: string;
  matcher_version: string;
  is_override_active: boolean;
};

const PAGE_SIZE = 500;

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

// The inventory snapshot does not project brand. Read only the two catalog fields,
// scoped to the current tenant, with one paginated query (not one per row).
export async function fetchInventoryBrands(tenantId: string) {
  if (!tenantId) throw new Error('Tenant context required');
  const brands = new Map<string, string | null>();
  let expected: number | null = null;
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error, count } = await supabase.from('items')
      .select('id,brand', { count: 'exact' }).eq('tenant_id', tenantId)
      .eq('is_active', true).order('id', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data || count === null || (expected !== null && count !== expected))
      throw new Error('Incomplete brand coverage');
    expected = count;
    for (const row of data) {
      if (brands.has(row.id)) throw new Error('Duplicate catalog item in brand lookup');
      brands.set(row.id, row.brand?.trim() || null);
    }
    if (brands.size === expected) return brands;
    if (data.length < PAGE_SIZE || brands.size > expected)
      throw new Error('Incomplete brand coverage');
  }
}

// RPC applies store authorization, verified identity, effective override and freshness
// rules. Null item ID is its documented all-items path. Pagination avoids silent limits.
export async function fetchInventoryCompetitorPrices(storeId: string) {
  if (!storeId) throw new Error('Store context required');
  const rows: EffectiveRow[] = [];
  const keys = new Set<string>();
  let expected: number | null = null;
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error, count } = await supabase.rpc('get_effective_competitor_prices',
      { p_store_id: storeId, p_item_id: null }, { count: 'exact' })
      .order('item_id', { ascending: true }).order('competitor_key', { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data || count === null || (expected !== null && count !== expected))
      throw new Error('Incomplete competitor price coverage');
    expected = count;
    for (const row of data) {
      const key = JSON.stringify([row.item_id, row.competitor_key]);
      if (keys.has(key)) throw new Error('Duplicate effective competitor price');
      keys.add(key);
      rows.push(row);
    }
    if (rows.length === expected) return summarizeInventoryCompetitorPrices(rows);
    if (data.length < PAGE_SIZE || rows.length > expected)
      throw new Error('Incomplete competitor price coverage');
  }
}

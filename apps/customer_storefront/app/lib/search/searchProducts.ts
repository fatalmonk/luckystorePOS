import { unstable_cache } from 'next/cache';
import { supabase as defaultSupabase } from '../supabase';
import { isAnonymousStorefrontClient } from '../supabase/anonymousStorefront';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Product } from '../products/types';
import { createProductId, resolveProductSearchPagination } from '../products/types';
import { isMissingItemTranslationsTableError } from '../translationErrors';
import { STOREFRONT_STORE_ID } from '../products/constants';

export interface SearchOptions {
  query?: string;
  storeId?: string;
  categoryId?: string | null;
  categoryIds?: string[];
  limit?: number;
  consistentSnapshot?: boolean;
  offset?: number;
  page?: number;
  supabaseClient?: SupabaseClient | any;
}

export interface SearchProductResult extends Product {
  bengaliName?: string;
  bengaliDescription?: string;
  searchTerms?: string[];
}

export interface SearchProductsResponse {
  products: SearchProductResult[];
  hasMore: boolean;
}

const DEFAULT_STORE_ID = STOREFRONT_STORE_ID;
export const MAX_STOREFRONT_OFFSET = 100_000;
const DEFAULT_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
  || process.env.SUPABASE_URL
  || 'supabase-url-not-configured';

interface CachedSearchOptions {
  query: string;
  storeId: string;
  categoryId: string | null;
  categoryIds?: string[];
  limit: number;
  offset: number;
  consistentSnapshot: boolean;
}

class DegradedSearchError extends Error {
  response: SearchProductsResponse;
  constructor(response: SearchProductsResponse) {
    super('Search results degraded due to translation lookup failure');
    this.name = 'DegradedSearchError';
    this.response = response;
  }
}

// Keep the existing 60-second search freshness window, but share results in
// Next's Data Cache so repeated searches across separate Vercel instances do
// not each repeat the same PostgREST/RPC reads.
const searchDefaultStorefrontProducts = unstable_cache(
  async (options: CachedSearchOptions) =>
    searchStorefrontProductsUncached({ ...options, supabaseClient: defaultSupabase }),
  ['storefront-catalog-search-v1', DEFAULT_SUPABASE_URL],
  { revalidate: 60, tags: ['storefront-catalog-search'] }
);

function sanitizePostgrestSearchTerm(input: string): string {
  // Strip PostgREST syntax characters and wildcards to prevent filter injection
  return input.replace(/[(),.*%\\":{}'"[\]]/g, ' ').trim().replace(/\s+/g, ' ');
}

export async function searchStorefrontProducts(options: SearchOptions = {}): Promise<SearchProductsResponse> {
  const { limit, offset } = resolveProductSearchPagination(options, 50);
  const normalizedQuery = (options.query ?? '').trim().toLowerCase();
  const cacheOptions: CachedSearchOptions = {
    query: normalizedQuery,
    storeId: options.storeId ?? DEFAULT_STORE_ID,
    categoryId: options.categoryId ?? null,
    categoryIds: options.categoryIds,
    limit,
    offset,
    consistentSnapshot: options.consistentSnapshot === true,
  };

  // Test and custom callers may provide a distinct client; keep those isolated
  // from the shared production catalog cache. The dedicated anonymous storefront
  // client is not isolated — it reads the same public catalog over the same URL
  // and credentials as the default client — so it must keep sharing the Data
  // Cache rather than forcing an uncached read on every render.
  if (
    options.supabaseClient &&
    options.supabaseClient !== defaultSupabase &&
    !isAnonymousStorefrontClient(options.supabaseClient)
  ) {
    try {
      return await searchStorefrontProductsUncached({ ...cacheOptions, supabaseClient: options.supabaseClient });
    } catch (err) {
      if (err instanceof DegradedSearchError) {
        if (options.consistentSnapshot) throw err;
        return err.response;
      }
      throw err;
    }
  }

  try {
    return await searchDefaultStorefrontProducts(cacheOptions);
  } catch (err) {
    if (err instanceof DegradedSearchError) {
      if (options.consistentSnapshot) throw err;
      return err.response;
    }
    throw err;
  }
}

async function searchStorefrontProductsUncached({
  query = '',
  storeId = DEFAULT_STORE_ID,
  categoryId = null,
  categoryIds,
  limit = 50,
  offset,
  page,
  consistentSnapshot = false,
  supabaseClient = defaultSupabase,
}: SearchOptions): Promise<SearchProductsResponse> {
  const actualOffset = offset !== undefined ? offset : (page ?? 0) * limit;
  if (!Number.isSafeInteger(actualOffset) || actualOffset < 0 || actualOffset > 100_000) {
    throw new Error('Storefront catalogue offset is out of range');
  }
  const cleanQuery = query.trim().toLowerCase();
  const safeQuery = sanitizePostgrestSearchTerm(cleanQuery);

  // Consistent-snapshot requests are bounded: fail fast before any database lookups.
  if (consistentSnapshot && (categoryId === null || (categoryIds && categoryIds.length > 0) || actualOffset !== 0 || limit !== 1000)) {
    throw new Error("Consistent snapshot requires one bounded exact-category request");
  }

  let translationMatchedItemIds: string[] = [];
  let preQueryTranslationDegraded = false;
  let translationDegraded = false;

  // 1. If searching with a text query, match published Bengali translations before pagination using sanitized predicate
  if (safeQuery.length > 0) {
    try {
      const { data: transMatches, error: transError } = await (supabaseClient as any)
        .from('item_translations')
        .select('item_id')
        .eq('locale', 'bn')
        .eq('review_status', 'published')
        .limit(1000)
        .or(`name.ilike.%${safeQuery}%,description.ilike.%${safeQuery}%,search_terms.cs.{${safeQuery}}`);

      if (transError) {
        if (!isMissingItemTranslationsTableError(transError)) {
          console.error('Failed to match item translations for search:', transError);
          preQueryTranslationDegraded = true;
        }
      } else if (transMatches) {
        translationMatchedItemIds = transMatches
          .map((t: any) => String(t.item_id || ''))
          .filter((id: string) => id.length > 0);
      }
    } catch (err) {
      console.error('Unexpected error matching translations:', err);
      preQueryTranslationDegraded = true;
    }
  }

  // 2. Fetch primary storefront search items
  let targetCategoryIds: (string | null)[] = [categoryId];
  if (categoryIds && categoryIds.length > 0) {
    targetCategoryIds = categoryIds;
  }

  const rawRowsMap = new Map<string, any>();
  let snapshotHasMore = false;
  let snapshotTotalCount: number | null = null;
  const rpcPageSize = 1000;
  const singleCategory = targetCategoryIds.length === 1;
  const rowsNeeded = actualOffset + limit + 1;
  const rowsToFetchPerCategory = singleCategory ? limit + 1 : rowsNeeded;
  const initialOffset = singleCategory ? actualOffset : 0;

  for (const catId of targetCategoryIds) {
    let fetched = 0;
    let rpcOffset = initialOffset;

    while (fetched < rowsToFetchPerCategory) {
      const pageLimit = Math.min(rpcPageSize, rowsToFetchPerCategory - fetched);
      const { data, error: posError } = await (supabaseClient as any).rpc(
        consistentSnapshot ? 'search_storefront_catalog_snapshot_v1' : 'search_storefront_catalog_v2', {
          p_store_id: storeId,
          p_query: cleanQuery,
          p_category_id: catId,
          p_item_ids: translationMatchedItemIds,
          p_limit: pageLimit,
          p_offset: rpcOffset,
        },
      );
      const posItems = consistentSnapshot ? data?.items : data;
      if (consistentSnapshot) {
        snapshotHasMore = data?.has_more === true;
        snapshotTotalCount = data?.total_count;
      }

      if (posError || !Array.isArray(posItems)) {
        console.error('storefront catalog RPC failed:', posError);
        throw new Error('Search service temporarily unavailable');
      }
      if (consistentSnapshot &&
          (typeof data?.has_more !== 'boolean' || !Number.isSafeInteger(data?.total_count) ||
           data.total_count < 0 || data.has_more !== (data.total_count > 1000))) {
        console.error('storefront catalog snapshot contract violation:', {
          has_more: data?.has_more,
          total_count: data?.total_count,
        });
        throw new Error('Search service temporarily unavailable');
      }
      for (const item of posItems) {
        const id = String(item.item_id ?? item.id ?? '').trim();
        if (consistentSnapshot && (!id || rawRowsMap.has(id))) {
          throw new Error('Duplicate or missing ID in category snapshot');
        }
        if (id && !rawRowsMap.has(id)) rawRowsMap.set(id, item);
      }

      fetched += posItems.length;
      if (singleCategory || posItems.length < pageLimit) break;
      rpcOffset += posItems.length;
    }
  }

  const allRows = Array.from(rawRowsMap.values());
  if (consistentSnapshot && allRows.length !== Math.min(snapshotTotalCount ?? -1, 1000)) {
    throw new Error('Incomplete category snapshot');
  }
  const hasMore = consistentSnapshot ? snapshotHasMore : singleCategory
    ? allRows.length > limit
    : allRows.length > actualOffset + limit;
  const paginatedRows = singleCategory
    ? allRows.slice(0, limit)
    : allRows.slice(actualOffset, actualOffset + limit);

  // 4. Map RPC fields (mrp -> originalPrice / sale badge, sellable_qty -> stock)
  const items: SearchProductResult[] = paginatedRows.map((item: any) => {
    const id = createProductId(String(item.item_id ?? item.id ?? ''));
    const price = Number(item.price);
    const mrp = item.mrp ? Number(item.mrp) : undefined;
    const originalPrice = mrp && mrp > price ? mrp : undefined;
    const stock = Number(item.sellable_qty ?? 0);

    return {
      id,
      name: item.name,
      description: item.description || '',
      price,
      originalPrice,
      badge: originalPrice ? 'On Sale' : undefined,
      stock,
      unit: item.unit || 'pc',
      emoji: '',
      category: item.category || '',
      categoryId: item.category_id || undefined,
      category_id: item.category_id || undefined,
      brand: item.brand || '',
      imageUrl: item.image_url || undefined,
      image_url: item.image_url || undefined,
    };
  });

  // 5. Overlay published Bengali translations and search terms
  if (items.length > 0) {
    try {
      const itemIds = items.map((i) => String(i.id));
      const BATCH_SIZE = 100;
      const allTranslations: any[] = [];
      let batchError: any = null;

      for (let i = 0; i < itemIds.length; i += BATCH_SIZE) {
        const chunk = itemIds.slice(i, i + BATCH_SIZE);
        const { data: translations, error: transError } = await (supabaseClient as any)
          .from('item_translations')
          .select('item_id, name, description, search_terms')
          .in('item_id', chunk)
          .eq('locale', 'bn')
          .eq('review_status', 'published');

        if (transError) {
          batchError = transError;
          break;
        }
        if (translations) {
          allTranslations.push(...translations);
        }
      }

      if (batchError) {
        if (!isMissingItemTranslationsTableError(batchError)) {
          console.error('Failed to query item translations for search overlay:', batchError);
          translationDegraded = true;
        }
        // Conservative: on any batch error (including a missing translations
        // table) no product is marked resolved, so downstream overlays keep
        // their own DB fallback for genuinely unverified products.
      } else {
        const translationMap = new Map<string, any>();
        for (const t of allTranslations) {
          translationMap.set(String(t.item_id), t);
        }

        for (const item of items) {
          const trans = translationMap.get(String(item.id));
          if (trans) {
            item.bengaliName = trans.name;
            item.bengaliDescription = trans.description;
            item.searchTerms = trans.search_terms;
          }
          // The full id set was queried successfully; products without a row
          // are verified to have no published Bengali translation.
          item.bengaliTranslationResolved = true;
        }
      }
    } catch (err) {
      console.error('Unexpected error fetching translation overlays:', err);
      translationDegraded = true;
    }
  }

  const response: SearchProductsResponse = {
    products: items,
    hasMore,
  };

  if (preQueryTranslationDegraded && consistentSnapshot) {
    throw new DegradedSearchError(response);
  }

  return response;
}

import { MetadataRoute } from 'next';
import { supabase } from './lib/supabase';
import { getCachedCategories } from './lib/products/getCachedCategories';
import { toProductSlug } from './lib/products/slugify';
import { getCanonicalCategorySlug } from './lib/types';
import { isMissingItemTranslationsTableError } from './lib/translationErrors';
import { POPULAR_BRANDS, isProductOfBrand } from './lib/brandsData';
import { getPublishedGuides } from './lib/buying-guides/service';
import { guideUrl } from './lib/buying-guides/model';
import { getSeoPosts } from '../lib/notfair-client';
import { getBlogCanonicalUrl, getBlogPublicationDate } from '../lib/blog-seo';
import { isLocalContentOverrideSlug } from '../lib/notfair-local-overrides';
import { buildProductAlternateLanguages } from './lib/seo/productAlternates';
import { getProductGalleryImages } from './lib/products/productGalleryRegistry';

const BASE_URL = 'https://www.luckystore1947.com';
const STORE_ID = '4acf0fb2-f831-4205-b9f8-e1e8b4e6e8fd';
const IMAGE_HOST = 'images.luckystore1947.com';
const MAX_SITEMAP_IMAGES_PER_PRODUCT = 3;
export const revalidate = 86_400;

/**
 * Returns crawlable, canonical R2 image URLs for a product sitemap entry.
 *
 * Only URLs on the verified image host under the `/products/` bucket prefix are
 * eligible; external hotlinks and placeholder assets stay out because they are
 * not part of the verified image delivery pipeline, and Google requires every
 * image host to be verified in Search Console.
 *
 * Normalization is restricted to two verified transformations: stripping the
 * query string and the fragment. Catalog rows store some images with
 * `?t=<timestamp>` cache busters; the image worker serves byte-identical content
 * for the bare path (verified 2026-12-04: all 181 query-bearing catalog URLs
 * return HTTP 200 image/webp with identical SHA-256 with and without the query),
 * so stripping keeps one canonical URL instead of dropping those products.
 */
export function buildProductSitemapImages(product: { id: string; imageUrl?: string | null }): string[] {
  const curated = getProductGalleryImages(product.id)?.map((image) => image.url) ?? [];
  const candidates = [...curated, product.imageUrl ?? ''];

  const images: string[] = [];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const url = new URL(candidate, BASE_URL);
      if (url.protocol !== 'https:' || url.hostname !== IMAGE_HOST) continue;
      if (url.username || url.password || url.port) continue;
      if (!url.pathname.startsWith('/products/')) continue;
      if (/\/default\.svg$/i.test(url.pathname)) continue;
      url.search = '';
      url.hash = '';
      const normalized = url.toString();
      if (!images.includes(normalized)) images.push(normalized);
      if (images.length >= MAX_SITEMAP_IMAGES_PER_PRODUCT) break;
    } catch {
      // Ignore malformed image URLs instead of emitting an invalid sitemap entry.
    }
  }

  return images;
}

// Dynamic index pairs — reciprocal alternates & real DB-derived newest lastMod
const dynamicIndexRoutes = [
  {
    enPath: '',
    bnPath: '/bn',
    priority: 1.0,
    changefreq: 'daily',
  },
  {
    enPath: '/category',
    bnPath: '/bn/category',
    priority: 0.8,
    changefreq: 'daily',
  },
  {
    enPath: '/brand',
    bnPath: '/bn/brand',
    priority: 0.8,
    changefreq: 'daily',
  },
] as const;

// Truly static routes: audited for exact localized /bn/... route existence.
// Only routes with verified page implementations emit localized counterparts and alternates.
const staticRoutes = [
  {
    enPath: '/delivery',
    bnPath: '/bn/delivery',
    priority: 0.8,
    changefreq: 'weekly',
    lastMod: '2026-09-08T00:00:00Z',
  },
  {
    enPath: '/contact',
    bnPath: null,
    priority: 0.5,
    changefreq: 'monthly',
    lastMod: '2026-06-01T00:00:00Z',
  },
  {
    enPath: '/privacy',
    bnPath: null,
    priority: 0.3,
    changefreq: 'monthly',
    lastMod: '2026-06-01T00:00:00Z',
  },
  {
    enPath: '/terms',
    bnPath: '/bn/terms',
    priority: 0.3,
    changefreq: 'monthly',
    lastMod: '2026-11-04T00:00:00Z',
  },
  {
    enPath: '/about',
    bnPath: '/bn/about',
    priority: 0.5,
    changefreq: 'monthly',
    lastMod: '2026-11-04T00:00:00Z',
  },
  {
    enPath: '/return-policy',
    bnPath: '/bn/return-policy',
    priority: 0.4,
    changefreq: 'monthly',
    lastMod: '2026-11-04T00:00:00Z',
  },
  {
    enPath: '/security-policy',
    bnPath: null,
    priority: 0.3,
    changefreq: 'monthly',
    lastMod: '2026-06-01T00:00:00Z',
  },
  {
    enPath: '/data-deletion',
    bnPath: null,
    priority: 0.3,
    changefreq: 'monthly',
    lastMod: '2026-06-01T00:00:00Z',
  },
] as const;

// Dynamic category pages: shares the exact canonical slug normalization used by category routing
async function getCategories(): Promise<{ id?: string; slug: string; name?: string }[]> {
  try {
    const categories = await getCachedCategories();
    const seenSlugs = new Set<string>();
    const result: { id?: string; slug: string; name?: string }[] = [];

    for (const cat of categories) {
      const canonicalSlug = getCanonicalCategorySlug(cat.slug || cat.name);
      if (canonicalSlug && !seenSlugs.has(canonicalSlug)) {
        seenSlugs.add(canonicalSlug);
        result.push({ id: cat.id, slug: canonicalSlug, name: cat.name });
      }
    }

    return result;
  } catch (error) {
    console.error('Error fetching categories for sitemap:', error);
    return [];
  }
}

/**
 * Product Sitemap Eligibility Predicate
 */
export function isProductSitemapEligible(item: {
  id?: unknown;
  item_id?: unknown;
  name?: unknown;
  price?: unknown;
  is_active?: unknown;
  active?: unknown;
}): boolean {
  const id = item.id ?? item.item_id;
  const name = item.name;
  const price = Number(item.price);

  if (typeof id !== 'string' || id.trim().length === 0) return false;
  if (typeof name !== 'string' || name.trim().length === 0) return false;
  if (!Number.isFinite(price) || price <= 0) return false;

  if (item.is_active !== undefined && item.is_active !== true) return false;
  if (item.active !== undefined && item.active !== true) return false;

  return true;
}

// Dynamic product pages: enforces strict sitemap eligibility contract
async function getProducts(): Promise<{ id: string; name: string; brand: string; category: string; categoryId: string; imageUrl: string | null; updatedAt: string | null }[]> {
  try {
    // Protocol limit: 50,000 URLs per sitemap file. With up to 2 URLs per product (EN & BN),
    // cap at 24,000 products to strictly prevent crawlers rejecting an oversized single file.
    const MAX_SITEMAP_PRODUCTS = 24_000;
    const PAGE_SIZE = 1000;
    let offset = 0;
    const allProducts: { id: string; name: string; brand: string; category: string; categoryId: string; imageUrl: string | null; updatedAt: string | null }[] = [];

    while (allProducts.length < MAX_SITEMAP_PRODUCTS) {
      const fetchLimit = Math.min(PAGE_SIZE, MAX_SITEMAP_PRODUCTS - allProducts.length);
      const { data, error } = await supabase.rpc('search_storefront_catalog', {
        p_store_id: STORE_ID,
        p_query: '',
        p_category_id: null,
        p_limit: fetchLimit,
        p_offset: offset,
      });

      if (error) throw error;

      const rows = Array.isArray(data) ? data : [];
      if (rows.length === 0) break;

      for (const i of rows) {
        if (isProductSitemapEligible(i)) {
          allProducts.push({
            id: String(i.id ?? i.item_id).trim(),
            name: i.name.trim(),
            brand: String(i.brand || '').trim(),
            category: String(i.category || '').trim(),
            categoryId: String(i.category_id || '').trim(),
            imageUrl: typeof i.image_url === 'string' && i.image_url.trim() ? i.image_url.trim() : null,
            updatedAt: i.updated_at || i.created_at || null,
          });
          if (allProducts.length >= MAX_SITEMAP_PRODUCTS) break;
        }
      }

      if (rows.length < fetchLimit) break;
      offset += fetchLimit;
    }

    return allProducts;
  } catch (error) {
    console.error('Error fetching products for sitemap:', error);
    return [];
  }
}

async function getPublishedBengaliItemIds(): Promise<Set<string>> {
  try {
    const PAGE_SIZE = 1000;
    let offset = 0;
    const itemIds = new Set<string>();

    while (true) {
      const { data, error } = await (supabase as any)
        .from('item_translations')
        .select('item_id')
        .eq('locale', 'bn')
        .eq('review_status', 'published')
        .order('item_id', { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);

      if (error) {
        if (!isMissingItemTranslationsTableError(error)) {
          console.error('Error querying published item translations for sitemap:', error);
        }
        break;
      }

      const rows = data || [];
      for (const row of rows) {
        if (row.item_id) {
          itemIds.add(String(row.item_id));
        }
      }

      if (rows.length < PAGE_SIZE) {
        break;
      }

      offset += PAGE_SIZE;
    }

    return itemIds;
  } catch (error) {
    console.error('Unexpected error fetching published translations for sitemap:', error);
    return new Set<string>();
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, products, publishedBnItemIds, blogEntries] = await Promise.all([
    getCategories(),
    getProducts(),
    getPublishedBengaliItemIds(),
    getBlogEntries(),
  ]);

  const productUpdatedAts = products
    .map((p) => p.updatedAt)
    .filter((ts): ts is string => typeof ts === 'string' && ts.length > 0);

  const newestMod = productUpdatedAts.length
    ? new Date(productUpdatedAts.reduce((a, b) => (a > b ? a : b))).toISOString().split('.')[0] + 'Z'
    : undefined;

  const dynamicIndexEntries: MetadataRoute.Sitemap = [];
  for (const route of dynamicIndexRoutes) {
    const enUrl = `${BASE_URL}${route.enPath}`;
    const bnUrl = `${BASE_URL}${route.bnPath}`;

    dynamicIndexEntries.push({
      url: enUrl,
      ...(newestMod ? { lastModified: newestMod } : {}),
      changeFrequency: route.changefreq as any,
      priority: route.priority,
      alternates: {
        languages: {
          'en-BD': enUrl,
          'bn-BD': bnUrl,
          'x-default': enUrl,
        },
      },
    });

    dynamicIndexEntries.push({
      url: bnUrl,
      ...(newestMod ? { lastModified: newestMod } : {}),
      changeFrequency: route.changefreq as any,
      priority: route.priority,
      alternates: {
        languages: {
          'en-BD': enUrl,
          'bn-BD': bnUrl,
          'x-default': enUrl,
        },
      },
    });
  }

  const staticEntries: MetadataRoute.Sitemap = [];
  for (const route of staticRoutes) {
    const enUrl = `${BASE_URL}${route.enPath}`;
    const bnUrl = route.bnPath ? `${BASE_URL}${route.bnPath}` : null;

    staticEntries.push({
      url: enUrl,
      lastModified: route.lastMod,
      changeFrequency: route.changefreq as any,
      priority: route.priority,
      ...(bnUrl
        ? {
            alternates: {
              languages: {
                'en-BD': enUrl,
                'bn-BD': bnUrl,
                'x-default': enUrl,
              },
            },
          }
        : {}),
    });

    if (bnUrl) {
      staticEntries.push({
        url: bnUrl,
        lastModified: route.lastMod,
        changeFrequency: route.changefreq as any,
        priority: route.priority,
        alternates: {
          languages: {
            'en-BD': enUrl,
            'bn-BD': bnUrl,
            'x-default': enUrl,
          },
        },
      });
    }
  }

  const categoryEntries: MetadataRoute.Sitemap = [];
  for (const cat of categories) {
    const url = `${BASE_URL}/category/${cat.slug}`;
    const bnUrl = `${BASE_URL}/bn/category/${cat.slug}`;
    const catProducts = products.filter(
      (p) =>
        (cat.id && p.categoryId && p.categoryId === cat.id) ||
        (p.category && getCanonicalCategorySlug(p.category) === cat.slug) ||
        (cat.name && p.category && p.category.toLowerCase() === cat.name.toLowerCase())
    );
    const catUpdatedAts = catProducts
      .map((p) => p.updatedAt)
      .filter((ts): ts is string => typeof ts === 'string' && ts.length > 0);
    const catLastMod = catUpdatedAts.length
      ? new Date(catUpdatedAts.reduce((a, b) => (a > b ? a : b))).toISOString().split('.')[0] + 'Z'
      : undefined;

    categoryEntries.push({
      url,
      ...(catLastMod ? { lastModified: catLastMod } : {}),
      changeFrequency: 'daily',
      priority: 0.9,
      alternates: {
        languages: {
          'en-BD': url,
          'bn-BD': bnUrl,
          'x-default': url,
        },
      },
    });
    categoryEntries.push({
      url: bnUrl,
      ...(catLastMod ? { lastModified: catLastMod } : {}),
      changeFrequency: 'daily',
      priority: 0.9,
      alternates: {
        languages: {
          'en-BD': url,
          'bn-BD': bnUrl,
          'x-default': url,
        },
      },
    });
  }

  const brandEntries: MetadataRoute.Sitemap = [];
  for (const brand of POPULAR_BRANDS) {
    const url = `${BASE_URL}/brand/${brand.slug}`;
    const bnUrl = `${BASE_URL}/bn/brand/${brand.slug}`;
    const brandProducts = products.filter((p) => isProductOfBrand(p, brand));
    const brandUpdatedAts = brandProducts
      .map((p) => p.updatedAt)
      .filter((ts): ts is string => typeof ts === 'string' && ts.length > 0);
    const brandLastMod = brandUpdatedAts.length
      ? new Date(brandUpdatedAts.reduce((a, b) => (a > b ? a : b))).toISOString().split('.')[0] + 'Z'
      : undefined;

    brandEntries.push({
      url,
      ...(brandLastMod ? { lastModified: brandLastMod } : {}),
      changeFrequency: 'daily',
      priority: 0.8,
      alternates: {
        languages: {
          'en-BD': url,
          'bn-BD': bnUrl,
          'x-default': url,
        },
      },
    });
    brandEntries.push({
      url: bnUrl,
      ...(brandLastMod ? { lastModified: brandLastMod } : {}),
      changeFrequency: 'daily',
      priority: 0.8,
      alternates: {
        languages: {
          'en-BD': url,
          'bn-BD': bnUrl,
          'x-default': url,
        },
      },
    });
  }

  const productEntries: MetadataRoute.Sitemap = [];
  for (const product of products) {
    const slug = toProductSlug(product.name, product.id);
    const url = `${BASE_URL}/product/${slug}`;
    const bnUrl = `${BASE_URL}/bn/product/${slug}`;
    const sitemapImages = buildProductSitemapImages(product);
    const imageEntries = sitemapImages.length > 0 ? { images: sitemapImages } : {};
    const lastMod = product.updatedAt
      ? { lastModified: new Date(product.updatedAt).toISOString().split('.')[0] + 'Z' }
      : {};

    const hasPublishedBn = publishedBnItemIds.has(product.id);
    const languages = buildProductAlternateLanguages({
      canonicalEnUrl: url,
      canonicalBnUrl: bnUrl,
      isBengaliIndexable: hasPublishedBn,
    });

    productEntries.push({
      url,
      ...lastMod,
      ...imageEntries,
      changeFrequency: 'daily',
      priority: 0.8,
      alternates: {
        languages,
      },
    });

    if (hasPublishedBn) {
      productEntries.push({
        url: bnUrl,
        ...lastMod,
        ...imageEntries,
        changeFrequency: 'daily',
        priority: 0.8,
        alternates: {
          languages,
        },
      });
    }
  }

  const weeklyDealsEnUrl = `${BASE_URL}/best/dealoftheweek`;
  const weeklyDealsBnUrl = `${BASE_URL}/bn/best/dealoftheweek`;

  return [
    {
      url: weeklyDealsEnUrl,
      changeFrequency: 'weekly',
      priority: 0.8,
      alternates: { languages: { 'en-BD': weeklyDealsEnUrl, 'bn-BD': weeklyDealsBnUrl, 'x-default': weeklyDealsEnUrl } },
    },
    {
      url: weeklyDealsBnUrl,
      changeFrequency: 'weekly',
      priority: 0.8,
      alternates: { languages: { 'en-BD': weeklyDealsEnUrl, 'bn-BD': weeklyDealsBnUrl, 'x-default': weeklyDealsEnUrl } },
    },
    ...getPublishedGuides().map(guide => ({ url: guideUrl(guide.slug), lastModified: guide.updatedAt! })),
    ...dynamicIndexEntries,
    ...staticEntries,
    ...categoryEntries,
    ...brandEntries,
    ...productEntries,
    ...blogEntries,
  ];
}

async function getBlogEntries(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [{ url: `${BASE_URL}/blog` }];
  try {
    const posts = await getSeoPosts({ revalidate });
    const seen = new Set<string>();
    for (const post of posts) {
      if (!post.slug.trim() || (!isLocalContentOverrideSlug(post.slug) && !getBlogPublicationDate(post.published_at)) || seen.has(post.slug)) continue;
      seen.add(post.slug);
      // Publication does not establish a last-modification timestamp.
      entries.push({ url: getBlogCanonicalUrl(post.slug) });
    }
  } catch {
    // A provider outage must never remove product/category/static sitemap entries.
    // Avoid logging upstream error details, which can contain private response data.
    console.warn('Blog sitemap unavailable; preserving non-blog entries.');
  }
  return entries;
}

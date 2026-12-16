import 'server-only';
import { z } from 'zod';
import type { SeoFetchOptions, SeoPost, SeoPostSummary } from 'notfair-nextjs-blog';
import { validateNotFairContent, logValidationIssues, getValidationSummary, type ValidationIssue, type ValidationFinding } from './canonical-facts';
import { DELIVERY_POLICY, COVERED_AREAS } from '../app/lib/deliveryData';
import { isLocalContentOverrideSlug, type LocalContentOverrideSlug } from './notfair-local-overrides';

const summarySchema = z.object({
  id: z.number(),
  title: z.string().min(1),
  slug: z.string().min(1),
  meta_description: z.string().nullable(),
  tags: z.array(z.string()),
  image_url: z.string().url(),
  reading_time_minutes: z.number().nullable(),
  published_at: z.string().nullable(),
  created_at: z.string(),
});
const indexSchema = z.object({ posts: z.array(summarySchema) });
const detailSchema = z.object({ post: summarySchema.extend({ content_html: z.string() }).nullable() });

// Local content overrides for known misleading NotFair articles.
// These retain the original URLs but replace content with verified Lucky Store facts.
// Temporary: retirement criteria in system-docs/notfair-seo-integration.md §8.
// Source of truth: DELIVERY_POLICY in apps/customer_storefront/app/lib/deliveryData.ts
// and store information in apps/customer_storefront/app/lib/i18n/dictionaries.ts
// LS-COMMERCE-P0-20261213 Option B compliance:
// - Free delivery within 1 km for orders ৳500+
// - Paid delivery beyond 1 km subject to verified coverage
// - No invented maximum service distance or extended delivery fees
// - No unsupported historical continuity claims (same counter since 1947 removed)
// - No internal implementation terminology (geofencing references removed)
// Images use verified repo-bundled assets served from the canonical www host
// (no production R2 uploads); see system-docs/notfair-seo-integration.md §8.
const LOCAL_CONTENT_OVERRIDES: Record<LocalContentOverrideSlug, SeoPost> = {
  'lucky-store-chawkbazar-is-there-a-shop-or-delivery': {
    id: -1,
    title: 'Lucky Store Chawkbazar: Your Local Grocery Shop & Delivery',
    slug: 'lucky-store-chawkbazar-is-there-a-shop-or-delivery',
    meta_description:
      `Lucky Store was established in ${DELIVERY_POLICY.establishedYear} and re-established in ${DELIVERY_POLICY.reestablishedYear}. Free delivery on ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt}+ within ${DELIVERY_POLICY.radiusKm} km.`,
    tags: ['Chawkbazar', 'Chattogram', 'Grocery', 'Delivery', 'Local Shop'],
    image_url: 'https://www.luckystore1947.com/images/hero-reference.webp',
    reading_time_minutes: 4,
    // Publication timestamp verified on the existing public article (OG and JSON-LD, 2026-12-16).
    published_at: '2026-10-29T16:16:13.418Z',
    created_at: '', // Provider creation timestamp is unknown; never used for publication metadata.
    content_html: `
      <p><strong>Yes, Lucky Store is a real, physical grocery shop in Chawkbazar.</strong> Established in ${DELIVERY_POLICY.establishedYear} and re-established in ${DELIVERY_POLICY.reestablishedYear}.</p>

      <h2 id="visit-us">Visit our shop</h2>
      <p><strong>Address:</strong> ${DELIVERY_POLICY.hubAddress}, Bangladesh</p>
      <p><strong>Established:</strong> ${DELIVERY_POLICY.establishedYear}; re-established in ${DELIVERY_POLICY.reestablishedYear}</p>
      <p>Shop in person or order online for local delivery.</p>

      <h2 id="delivery">Local delivery from our Chawkbazar store</h2>
      <ul>
        <li><strong>Standard delivery zone:</strong> ${DELIVERY_POLICY.radiusKm} km from our Chawkbazar shop</li>
        <li><strong>Free delivery:</strong> Orders ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt} and above within ${DELIVERY_POLICY.radiusKm} km</li>
        <li><strong>Standard delivery fee:</strong> ৳${DELIVERY_POLICY.standardDeliveryFeeBdt} for orders below ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt} within ${DELIVERY_POLICY.radiusKm} km</li>
        <li><strong>Delivery hours:</strong> ${DELIVERY_POLICY.deliveryHours.display}, including weekends and holidays</li>
        <li><strong>Payment:</strong> Cash on Delivery or bKash after doorstep inspection</li>
        <li><strong>Fulfilment:</strong> Orders are picked and packed directly from our Chawkbazar shelves by in-store staff</li>
      </ul>

      <h2 id="extended-delivery">Delivery beyond 1 km</h2>
      <p>${DELIVERY_POLICY.extendedDeliveryCopy.en}</p>

      <h2 id="coverage">Neighbourhoods within our 1 km delivery area</h2>
      <p>Standard-zone coverage includes only addresses within ${DELIVERY_POLICY.radiusKm} km around our Chawkbazar store. This includes nearby parts of:</p>
      <ul>${COVERED_AREAS.map(area => `<li>${area.name}</li>`).join('')}</ul>
      <p>Free delivery applies only to eligible orders within the standard zone. Contact us before ordering outside that zone.</p>

      <h2 id="ordering">How to order</h2>
      <ol>
        <li>Browse products on this website</li>
        <li>Add items to your cart</li>
        <li>At checkout, provide your building name, road and nearest landmark. For delivery beyond the standard zone, contact us before placing an order</li>
        <li>Our team confirms availability and delivery timing</li>
        <li>Inspect your order at the door before paying</li>
      </ol>
    `,
  },
  'chattogram-grocery-delivery-for-busy-professionals': {
    id: -2,
    title: 'Chattogram Grocery Delivery for Busy Professionals',
    slug: 'chattogram-grocery-delivery-for-busy-professionals',
    meta_description:
      `Order groceries online from Lucky Store. Free delivery on ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt}+ within ${DELIVERY_POLICY.radiusKm} km of Chawkbazar. Extended delivery subject to confirmation.`,
    tags: ['Chattogram', 'Grocery Delivery', 'Busy Professionals', 'Chawkbazar', 'Cash on Delivery'],
    image_url: 'https://www.luckystore1947.com/images/tea-time.webp',
    reading_time_minutes: 5,
    published_at: null, // Original public URL returned 404; publication date unverified.
    created_at: '', // Unknown provider timestamp; publication consumers use published_at only.
    content_html: `
      <p><strong>Lucky Store delivers groceries directly from our Chawkbazar shop to your door in Chattogram.</strong> Lucky Store was established in ${DELIVERY_POLICY.establishedYear} and re-established in ${DELIVERY_POLICY.reestablishedYear}.</p>

      <h2 id="delivery-details">Delivery details that matter</h2>
      <ul>
        <li><strong>Service area:</strong> Standard zone within ${DELIVERY_POLICY.radiusKm} km of our Chawkbazar store (${DELIVERY_POLICY.hubAddress})</li>
        <li><strong>Hours:</strong> ${DELIVERY_POLICY.deliveryHours.display}; delivery timing subject to confirmation</li>
        <li><strong>Free delivery:</strong> Orders ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt}+ within ${DELIVERY_POLICY.radiusKm} km</li>
        <li><strong>Standard fee:</strong> ৳${DELIVERY_POLICY.standardDeliveryFeeBdt} for orders below ৳${DELIVERY_POLICY.freeDeliveryThresholdBdt} within ${DELIVERY_POLICY.radiusKm} km</li>
        <li><strong>Payment:</strong> Cash on Delivery or bKash — pay only after inspecting your order at the door</li>
        <li><strong>No subscription:</strong> Order whenever you need, no minimum frequency</li>
      </ul>

      <h2 id="extended-delivery">Delivery beyond 1 km</h2>
      <p>${DELIVERY_POLICY.extendedDeliveryCopy.en}</p>

      <h2 id="coverage-map">Where we deliver</h2>
      <p>Our standard delivery zone includes addresses within ${DELIVERY_POLICY.radiusKm} km in ${COVERED_AREAS.map(area => area.name).join(', ')}.</p>

      <h2 id="why-lucky-store">Why professionals choose Lucky Store</h2>
      <ul>
        <li><strong>Local shop:</strong> Browse groceries and household essentials from our Chawkbazar shop</li>
        <li><strong>Doorstep inspection:</strong> Check every item before you pay</li>
        <li><strong>Availability:</strong> Product availability is subject to confirmation</li>
        <li><strong>No app required:</strong> Order from any browser; mobile site works like an app</li>
      </ul>

      <h2 id="ordering-process">Order in 4 steps</h2>
      <ol>
        <li>Browse <a href="/brand">brands</a> and <a href="/category">categories</a></li>
        <li>Add available items to your cart</li>
        <li>Provide your address and landmark; contact our team before ordering beyond the standard zone</li>
        <li>Confirm delivery timing, inspect at the door, pay Cash on Delivery or bKash</li>
      </ol>
    `,
  },
};

// SDK v0.4.1 collapses HTTP and JSON failures into empty/missing content.
// Keep its UI and types, but distinguish failures at the HTTP boundary here.
async function contentFetch(slug: string | undefined, opts: SeoFetchOptions): Promise<Response> {
  const key = process.env.NOTFAIR_SEO_API_KEY;
  if (!key) throw new Error('NotFair: NOTFAIR_SEO_API_KEY is not set');
  const base = process.env.NOTFAIR_SEO_API_URL ?? 'https://notfair.co/api/seo/content';
  const url = new URL(base);
  if (url.protocol !== 'https:') {
    throw new Error(`NotFair: Only HTTPS endpoints are allowed, got ${url.protocol}`);
  }
  if (slug !== undefined) url.searchParams.set('slug', slug);
  return fetch(url.toString(), {
    headers: { authorization: `Bearer ${key}` },
    next: { revalidate: opts.revalidate ?? 3600 },
  });
}

async function readBody(response: Response): Promise<unknown> {
  if (!response.ok) throw new Error(`NotFair: HTTP ${response.status}`);
  try {
    return await response.json();
  } catch {
    // Do not expose remote bodies, URLs or credentials in error messages.
    throw new Error('NotFair: invalid JSON response');
  }
}

export async function getSeoPosts(opts: SeoFetchOptions = {}): Promise<SeoPostSummary[]> {
  const parsed = indexSchema.safeParse(await readBody(await contentFetch(undefined, opts)));
  if (!parsed.success) throw new Error('NotFair: invalid index response');

  const posts = parsed.data.posts;

  // Content validation gate: validate index summaries (no extra fetches)
  // Full article validation happens in getSeoPost when the article is rendered
  const allIssues: ValidationIssue[] = [];
  for (const post of posts) {
    const issues = validateNotFairContent({
      ...post,
      content_html: '', // Index doesn't have full content; validation on title/meta only
    } as SeoPost);
    allIssues.push(...issues);
  }

  if (allIssues.length > 0) {
    logValidationIssues(allIssues, posts.length);
  }

  // Merge local overrides into the index so corrected articles appear with accurate titles/descriptions
  const overrideSummaries: SeoPostSummary[] = Object.values(LOCAL_CONTENT_OVERRIDES).map((post) => ({
    id: post.id,
    title: post.title,
    slug: post.slug,
    meta_description: post.meta_description,
    tags: post.tags,
    image_url: post.image_url,
    reading_time_minutes: post.reading_time_minutes,
    published_at: post.published_at,
    created_at: post.created_at,
  }));

  // Replace any NotFair posts with the same slug, then append overrides that aren't in the index
  const overrideSlugs = new Set(overrideSummaries.map((p) => p.slug));
  const filteredPosts = posts.filter((p) => !overrideSlugs.has(p.slug));
  return [...filteredPosts, ...overrideSummaries];
}

export async function getSeoPost(slug: string, opts: SeoFetchOptions = {}): Promise<SeoPost | null> {
  // Check for local content override first (for known misleading articles)
  const override = isLocalContentOverrideSlug(slug) ? LOCAL_CONTENT_OVERRIDES[slug] : undefined;
  if (override) {
    // Override copy is static and tested, but keep the advisory gate covering it too.
    const issues = validateNotFairContent(override);
    if (issues.length > 0) {
      logValidationIssues(issues, 1);
    }
    return override;
  }

  const response = await contentFetch(slug, opts);
  if (response.status === 404) return null;
  const parsed = detailSchema.safeParse(await readBody(response));
  if (!parsed.success) throw new Error('NotFair: invalid article response');
  const post = parsed.data.post;

  // Content validation gate: check article against verified Lucky Store facts
  // This runs on every non-overridden article fetch to catch new misleading content
  if (post) {
    const issues = validateNotFairContent(post);
    if (issues.length > 0) {
      logValidationIssues(issues, 1);
      // Do not throw — validation is advisory for human review, not a hard block
      // A future enhancement could route high-severity issues to a review queue
    }
  }

  return post;
}

// Export validation utilities for testing and external use
export { validateNotFairContent, logValidationIssues, getValidationSummary, type ValidationIssue, type ValidationFinding } from './canonical-facts';

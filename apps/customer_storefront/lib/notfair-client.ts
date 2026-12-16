import 'server-only';
import { z } from 'zod';
import type { SeoFetchOptions, SeoPost, SeoPostSummary } from 'notfair-nextjs-blog';
import { validateNotFairContent, logValidationIssues, getValidationSummary, type ValidationIssue, type ValidationFinding } from './canonical-facts';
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
    id: 0,
    title: 'Lucky Store Chawkbazar: Your Local Grocery Shop & Delivery',
    slug: 'lucky-store-chawkbazar-is-there-a-shop-or-delivery',
    meta_description:
      'Lucky Store has served Chawkbazar since 1947. Visit our shop at 665 Percival Hill Road, Emdad Park, or order online for delivery within 1 km. Free delivery on ৳500+, Cash on Delivery, doorstep inspection.',
    tags: ['Chawkbazar', 'Chattogram', 'Grocery', 'Delivery', 'Local Shop'],
    image_url: 'https://www.luckystore1947.com/images/hero-reference.webp',
    reading_time_minutes: 4,
    published_at: '2024-01-15T00:00:00.000Z',
    created_at: '2024-01-15T00:00:00.000Z',
    content_html: `
      <p><strong>Yes, Lucky Store is a real, physical grocery shop in Chawkbazar.</strong> We have served the neighbourhood since 1947.</p>

      <h2 id="visit-us">Visit our shop</h2>
      <p><strong>Address:</strong> 665 Percival Hill Road, Emdad Park, Chawkbazar, Chattogram 4203, Bangladesh</p>
      <p><strong>Established:</strong> 1947</p>
      <p>Families in Chawkbazar have bought their daily groceries from our shop for decades, and you can now order from it online for local delivery.</p>

      <h2 id="delivery">Local delivery from our Chawkbazar store</h2>
      <ul>
        <li><strong>Delivery radius:</strong> 1 km from our Chawkbazar shop (verified delivery area)</li>
        <li><strong>Free delivery:</strong> Orders ৳500 and above within 1 km</li>
        <li><strong>Standard delivery fee:</strong> ৳40 for orders below ৳500 within 1 km</li>
        <li><strong>Delivery hours:</strong> 09:00 AM – 12:30 AM daily, including weekends and holidays</li>
        <li><strong>Payment:</strong> Cash on Delivery or bKash after doorstep inspection</li>
        <li><strong>Fulfilment:</strong> Orders are picked and packed directly from our Chawkbazar shelves by in-store staff</li>
      </ul>

      <h2 id="extended-delivery">Delivery beyond 1 km</h2>
      <p>Paid delivery beyond the 1 km radius is available subject to verified coverage. Contact our team at checkout with your address and nearest landmark to confirm eligibility. No fixed maximum distance or extended fee schedule is published — each request is verified individually.</p>

      <h2 id="coverage">Neighbourhoods within our 1 km delivery area</h2>
      <p>Coverage is strictly limited to areas and nearby parts of neighbourhoods falling within the verified 1 km boundary around our Chawkbazar store. This includes nearby parts of:</p>
      <ul>
        <li>Chawkbazar</li>
        <li>Parade Ground</li>
        <li>Chittagong College area</li>
        <li>Government Mohsin College area</li>
        <li>Siraj-ud-Daula Road</li>
        <li>Chandanpura</li>
        <li>Gani Bakery circle</li>
        <li>Subash Bose Road / Emdad Park</li>
        <li>Jamal Khan (accessible north parts)</li>
      </ul>
      <p>Addresses outside the 1 km delivery area are not covered for free delivery. Add your address at checkout and include a nearby landmark so the team can confirm coverage.</p>

      <h2 id="ordering">How to order</h2>
      <ol>
        <li>Browse products on this website</li>
        <li>Add items to your cart</li>
        <li>At checkout, provide your building name, road, and nearest landmark within our 1 km Chawkbazar delivery radius</li>
        <li>Our staff will call to confirm, then deliver same-day during delivery hours</li>
        <li>Inspect your order at the door before paying</li>
      </ol>
    `,
  },
  'chattogram-grocery-delivery-for-busy-professionals': {
    id: 0,
    title: 'Chattogram Grocery Delivery for Busy Professionals',
    slug: 'chattogram-grocery-delivery-for-busy-professionals',
    meta_description:
      'Order groceries online from Lucky Store in Chattogram. Delivery within 1 km of Chawkbazar, 09:00 AM–12:30 AM daily. Free on ৳500+, Cash on Delivery, doorstep inspection. Same-day from our Chawkbazar shelves.',
    tags: ['Chattogram', 'Grocery Delivery', 'Busy Professionals', 'Chawkbazar', 'Cash on Delivery'],
    image_url: 'https://www.luckystore1947.com/images/tea-time.webp',
    reading_time_minutes: 5,
    published_at: '2024-01-20T00:00:00.000Z',
    created_at: '2024-01-20T00:00:00.000Z',
    content_html: `
      <p><strong>Lucky Store delivers groceries directly from our Chawkbazar shop to your door in Chattogram.</strong> Our own staff pick, pack, and deliver from our Chawkbazar shelves, serving the neighbourhood since 1947.</p>

      <h2 id="delivery-details">Delivery details that matter</h2>
      <ul>
        <li><strong>Service area:</strong> Strictly within 1 km of our Chawkbazar store (665 Percival Hill Road, Emdad Park, Chawkbazar, Chattogram 4203)</li>
        <li><strong>Hours:</strong> 09:00 AM – 12:30 AM, 7 days a week (active delivery hours — orders placed during this window are fulfilled same-day)</li>
        <li><strong>Free delivery:</strong> Orders ৳500+ within 1 km</li>
        <li><strong>Standard fee:</strong> ৳40 for orders below ৳500 within 1 km</li>
        <li><strong>Payment:</strong> Cash on Delivery or bKash — pay only after inspecting your order at the door</li>
        <li><strong>No subscription:</strong> Order whenever you need, no minimum frequency</li>
      </ul>

      <h2 id="extended-delivery">Delivery beyond 1 km</h2>
      <p>Paid delivery beyond the 1 km radius is available subject to verified coverage. At checkout, enter your address and a nearby landmark. Our team confirms eligibility before dispatch — we do not publish a fixed maximum distance or extended fee schedule.</p>

      <h2 id="coverage-map">Where we deliver</h2>
      <p>Our verified 1 km delivery radius covers nearby parts of Chawkbazar, Parade Ground, Chittagong College area, Government Mohsin College area, Siraj-ud-Daula Road, Chandanpura, Gani Bakery circle, Subash Bose Road / Emdad Park, and accessible north parts of Jamal Khan.</p>

      <h2 id="why-lucky-store">Why professionals choose Lucky Store</h2>
      <ul>
        <li><strong>Same-day freshness:</strong> Dairy, produce, and frozen items come from our Chawkbazar shop</li>
        <li><strong>Doorstep inspection:</strong> Check every item before you pay</li>
        <li><strong>Real inventory:</strong> Only stock available in our shop appears online</li>
        <li><strong>No app required:</strong> Order from any browser; mobile site works like an app</li>
      </ul>

      <h2 id="ordering-process">Order in 4 steps</h2>
      <ol>
        <li>Browse <a href="/brand">genuine brands</a> (Radhuni, Aarong, Rupchanda, Teer, Nestlé, Polar, Ispahani, and more)</li>
        <li>Add to cart — prices match our Chawkbazar shelf labels</li>
        <li>Checkout with your Chawkbazar-area address and landmark</li>
        <li>Receive same-day, inspect at the door, pay Cash on Delivery or bKash</li>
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

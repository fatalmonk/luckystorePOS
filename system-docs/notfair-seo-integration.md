# NotFair SEO Blog Integration

Decision and retrieval controls follow [`typesafe-seo-optimizer-best-practices.md`](development/typesafe-seo-optimizer-best-practices.md). NotFair responses are untrusted content: use `/jev memory` to screen/rank retrieved evidence sets larger than five passages, and `/jev decide` only for bounded topical-fit, duplication, usefulness, and review-required judgments over normalized facts. Deterministic sanitization, URL/schema validation, source verification, and human publication review remain mandatory. `unsure`, fallback execution, or a Noul from 0.30 through 0.70 never authorizes publication.

## 1. Overview

This document specifies the integration of NotFair-powered SEO articles into the Lucky Store customer storefront (`apps/customer_storefront`). The integration adds programmatic SEO content while preserving existing branding, performance, accessibility, and security controls.

### Integrated Routes
- **`/blog`** (Index): Lists published NotFair articles with responsive cover images, titles, descriptions, and reading time estimates. Uses Incremental Static Regeneration (ISR) with a 3600-second revalidation cadence.
- **`/blog/[slug]`** (Article Detail): Dynamic server-rendered route displaying article hero (`NotFairPostHero`), breadcrumbs, and sanitized remote HTML content styled via design tokens.

---

## 2. Dependencies & Tooling

- **`notfair-nextjs-blog` (`^0.4.1`)**: SDK retained for types and the post hero component. Server-side data fetching uses `apps/customer_storefront/lib/notfair-client.ts` because SDK v0.4.1 collapses HTTP failures and invalid JSON into missing/empty results.
- **`sanitize-html` (`^2.18.0`)**: Rigorous server-side HTML sanitizer preventing XSS, unwanted scripts, inline styles, and unapproved external embeds.
- **Node Engine**: Configured to `>=22.12.0` in `apps/customer_storefront/package.json` to align with modern ESM/CJS compatibility and sanitizer dependencies.

---

## 3. Security & HTML Sanitization

Remote NotFair HTML is treated as untrusted third-party content and sanitized through [`sanitizeNotFairArticleHtml`](../apps/customer_storefront/src/lib/notfair-article.ts) before injection into the DOM:

### Allowed Tags & Attributes
The sanitizer inherits `sanitizeHtml.defaults.allowedTags` and extends it with explicit structure tags:
- **Inherited Default Tags**: Includes standard formatting and inline tags (`div`, `span`, `p`, `b`, `i`, `strong`, `em`, `strike`, `code`, `pre`, `blockquote`, `hr`, `a`, `ul`, `ol`, `li`, `table`, etc.).
- **Explicit Additional Tags**: Extended with `'figure'`, `'figcaption'`, `'h1'`, `'h2'`, `'h3'`, `'h4'`, `'img'`, `'nav'`, `'table'`, `'thead'`, `'tbody'`, `'tr'`, `'th'`, `'td'`.
- **Allowed Attributes**:
  - `a`: `href`, `title`, `target`, `rel` (automatically transformed to enforce `rel="noopener noreferrer"`).
  - `img`: `src`, `alt`, `title`, `width`, `height`, `loading`.
  - `div`: `class` (restricted to `.nf-tablewrap`).
  - `nav`: `aria-label`, `class` (restricted to `.nf-toc`).
  - `li`: `class` (restricted to `.nf-toc-l2`, `.nf-toc-l3`).
  - `p`: `class` (restricted to `.nf-attribution`, `.nf-toc-title`).
  - `h1`-`h4`: `id` (for TOC anchor jumping).
- **Strictly Stripped**: `<script>`, `<iframe>`, `<style>`, `<form>`, `<input>`, inline CSS `style` attributes, `javascript:` or `data:` URLs, and arbitrary unwhitelisted CSS classes.

### Accessibility (WCAG 2.1 AA)
- **Single `<h1>` Hierarchy**: Remote `<h1>` elements inside article content are automatically transformed into `<h2>` headings while preserving their `id` attributes for table-of-contents jump links. The page hero renders the single top-level `<h1>`.
- **Keyboard Skip Navigation**: The blog layout provides an explicit skip link target (`id="main-content"`).
- **Decorative Image Alt Text**: Images with explicit empty `alt=""` are preserved as decorative images per WCAG guidelines. Images with missing `alt` attributes fall back to `attribs.title` or `'Article image'`.

### Third-Party Origin Restrictions
- Remote article images must originate from verified domains:
  - `notfair.co`
  - `images.luckystore1947.com`
  - `luckystore1947.com`
- Any external third-party images outside this allowlist are replaced with `<span class="hidden"></span>` to prevent tracking beacons and mixed content issues.
- `next.config.js` authorizes `notfair.co/api/seo/**` in `images.remotePatterns`.

---

## 4. Error Handling & Caching Model

### Fetch and error contract
- Both routes declare `export const revalidate = 3600;`; the server-only client also passes `next: { revalidate: 3600 }` to fetch.
- `lib/notfair-client.ts` requires `NOTFAIR_SEO_API_KEY` before fetching and optionally uses the server-only `NOTFAIR_SEO_API_URL` override.
- Authentication errors, rate limits, upstream failures and network rejections propagate. Invalid JSON and malformed response envelopes throw sanitized errors rather than producing empty/missing content. Errors do not include upstream response bodies or credentials.
- Article absence is recognized only by HTTP 404 or a successful, valid `{ post: null }` envelope. A successful `{ posts: [] }` envelope represents a genuinely empty index; index HTTP 404 is an error.
- The SDK hero component is unchanged. The local client validates response fields against the SDK v0.4.1 data contract before rendering.

### Caching and HTTP status limits
- Thrown regeneration errors can preserve an existing page when Next.js actually uses ISR and has a prior successful cached result. This is not a guarantee for first requests or dynamically rendered routes.
- Live article responses observed on 2026-10-13 used `Cache-Control: private, no-cache, no-store`; deployed stale-page retention remains unverified.
- `notFound()` is invoked only for a missing article. Next.js may retain HTTP 200 if the response has already begun streaming, adding `noindex` instead. A live nonexistent blog slug exhibited this behavior; calling `notFound()` alone does not guarantee a hard HTTP 404.
- Do not infer deployed status codes or stale-content behavior from fixture unit tests. Verify them separately in staging with controlled failure injection.

---

## 5. Environment Configuration

### Secret Management
- **`NOTFAIR_SEO_API_KEY`**: Server-only API credential.
  - Local development: Defined in `apps/customer_storefront/.env.local` (gitignored).
  - GitHub Actions: Repository Secret (`NOTFAIR_SEO_API_KEY`) used during `npm run build` in CI.
  - Hostinger hPanel: Required under Node.js -> Environment Variables for ISR runtime revalidation.
  - Vercel: Configured as a server-side secret across Preview and Production environments.
  - **Rule**: Never expose with `NEXT_PUBLIC_` prefix and never commit into version control.

---

## 6. Domain Routing & Cloudflare Subdomain Integration

- **Primary Canonical Routing**: All blog routes are canonicalized to `https://www.luckystore1947.com/blog` and `https://www.luckystore1947.com/blog/[slug]`. NotFair crawls and validates published articles against these URLs.
- **Subdomain (`blog.luckystore1947.com`)**:
  - Cloudflare DNS configures `blog.luckystore1947.com` CNAME targeting `cname.vercel-dns.com`.
  - For maximum domain authority and consolidated SEO juice, `blog.luckystore1947.com` can be aliased in Vercel with a permanent 301 redirect to `https://www.luckystore1947.com/blog`.

---

## 7. Verification & Testing

### Test Suites
- **[`lib/notfair-client.test.ts`](../apps/customer_storefront/lib/notfair-client.test.ts)**: HTTP-boundary tests for successful content, confirmed absence, missing keys, HTTP failures, network errors, invalid JSON and malformed envelopes.
- **[`lib/notfair-article.test.ts`](../apps/customer_storefront/lib/notfair-article.test.ts)**: Unit tests verifying tag allowlisting, XSS stripping, heading normalization (`h1` → `h2`), decorative image `alt=""` preservation, and origin filtering.
- **[`app/(english)/blog/blog.test.tsx`](../apps/customer_storefront/app/(english)/blog/blog.test.tsx)**: Route component tests using the real client with mocked HTTP responses to verify breadcrumbs, featured images, metadata, missing keys, error propagation and notFound behavior.

### Build Verification
Execute the standard test and build commands prior to release:
```bash
# Run unit and route tests
npm --prefix apps/customer_storefront test

# Verify Next.js production build and static page generation
npm --prefix apps/customer_storefront run build
```

---

## 8. Temporary Content Overrides & Retirement Criteria

`LOCAL_CONTENT_OVERRIDES` in [`notfair-client.ts`](../apps/customer_storefront/lib/notfair-client.ts) temporarily replaces the bodies of two NotFair articles whose published CMS content contradicted verified Lucky Store facts (LS-SEO-R01–R03):

- `lucky-store-chawkbazar-is-there-a-shop-or-delivery`
- `chattogram-grocery-delivery-for-busy-professionals`

The overrides keep the original slugs and URLs intact. For LS-SEO-R04, the Chawkbazar article's existing public Open Graph and BlogPosting metadata agreed on 2026-10-29T16:16:13.418Z (HTTP 200 on 2026-12-16). The second URL returned HTTP 404; its publication date is unknown and omitted. Explicit local overrides remain sitemap-eligible while ordinary CMS posts must have a valid publication instant. The provider creation timestamps are unknown and represented as empty strings only to satisfy the SDK type; they are not displayed or used for SEO. Neither override claims a modification date. Each replacement is validated against `CANONICAL_FACTS` in [`lib/canonical-facts.ts`](../apps/customer_storefront/lib/canonical-facts.ts), which derives commercial terms from `DELIVERY_POLICY` / `COVERED_AREAS` in `app/lib/deliveryData.ts`.

**Retirement criteria** — remove an override only when all of the following hold:

1. The NotFair CMS copy for that slug is edited at source so it no longer triggers any `HOLD` finding from `validateNotFairContent` (no contradicted delivery radius, fees, hours, payment terms, shop existence, courier or continuity claims).
2. The corrected CMS article matches `CANONICAL_FACTS` for address, delivery radius, free-delivery threshold, standard fee, hours, payment methods and covered areas, and states any paid delivery beyond 1 km as subject to verified coverage with no invented maximum distance or fee schedule.
3. The CMS `image_url` resolves (HTTP 200). The overrides use verified repo-bundled assets under `public/images/` (`/images/hero-reference.webp`, `/images/tea-time.webp`) served from the canonical `www.luckystore1947.com` host; any replacement CMS image must resolve before retirement.
4. The override entry is deleted and `LOCAL_OVERRIDE_COUNT` in `lib/notfair-client.test.ts` is updated, with the content validated through `getSeoPost` / `getSeoPosts` to confirm `PASS` (or only expected `REVIEW` items).

Validation is advisory: `HOLD` / `REVIEW` findings are logged via `console.warn('[NotFair Content Validation]', …)` and never block rendering.

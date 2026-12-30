# Lucky Store Customer Storefront

Next.js 16.4.5 App Router storefront for Lucky Store 1947 ([luckystore1947.com](https://luckystore1947.com)).

## Features
- Bilingual shopping experience (English and Bengali)
- Mobile-first responsive UI with warm design token styling
- Real-time catalog search and category filtering via Supabase RPC
- Instant cart persistence, drawer, and streamlined checkout

## Development & Verification
- Dev server: `npm run dev --workspace=apps/customer_storefront`
- Typecheck: `npm run typecheck --workspace=apps/customer_storefront`
- Unit tests: `npx vitest run --root apps/customer_storefront`
- Production build: `npm run build --workspace=apps/customer_storefront`

## E2E Tests
Playwright E2E defaults to **Blood Browser** through `bloodwright-core/test` and `@context-dot-dev/blood-browser`. Set `BLOODWRIGHT_ENGINE=chromium` to roll back the Blood-supported suites to the Chromium engine.

```bash
cd apps/customer_storefront
npx playwright install chromium
npx playwright test --project=chromium
```

`--project=chromium` runs the Desktop Chrome project only. The Pixel 5 `Mobile Chrome` project is defined in `playwright.config.ts` but is not part of the Blood-default or CI-gated run; run it explicitly with `npx playwright test --project="Mobile Chrome"`.

Install Chromium from this workspace: `bloodwright-core` requires nested Playwright 1.66.1 (Chromium revision 1260), while the repository-root Playwright 1.62.1 installs a different revision.

The following suites remain on stock `@playwright/test` / Chromium with inline rationale comments:
- `auth-boundary.spec.ts` — auth runtime/TLS flows are not qualified on Blood Browser.
- `checkout.spec.ts` — checkout mutation flows are not qualified on Blood Browser.
- `commerce-surfaces.spec.ts` — multi-viewport full-page screenshots exceed Blood Browser's page memory limit.
- `delivery-skip-link.spec.ts` — Blood Browser 0.1.12 does not focus `#main-content` after skip-link activation.
- `seo-response-contract.spec.ts` — launches stock Chromium directly and requires seeded catalog fixtures.
- `visual-audit.spec.ts` — full-page homepage screenshots exceed Blood Browser's page memory limit.

Auth/checkout mutation suites require the isolated test Supabase project and its preflight guard; never run them with production credentials. See [ADR-001](docs/adr/0001-blood-browser-e2e-default.md) for the adoption decision and qualification scope.

## Deployment
- Production runs at `luckystore1947.com` on Hostinger behind Cloudflare. Vercel project `lucky-store` is used for previews.
- Storefront changes merged to `main` are released by [the Hostinger workflow](../../.github/workflows/storefront-hostinger.yml): it builds one immutable package, deploys it to staging, runs the configured smoke suite, then deploys the same package to production and smoke-checks both production hostnames. Playwright E2E and load checks are not wired into this workflow yet.
- Use the Vercel preview and dedicated Supabase test project for preview verification. Never point E2E order mutations at the production Supabase project; CI preflight blocks that target.

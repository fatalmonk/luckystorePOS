# ADR-001: Blood Browser as default storefront E2E browser

## Status
Accepted and implemented in PR #696 (squash merge `4de40730`, 2026-12-30)

## Date
2026-12-30

## Context
The customer storefront E2E suite runs on Playwright against the Next.js storefront. A local pilot on `document-language` and `hero-audit` showed pass parity between stock Chromium and Blood Browser with lower memory use. Adopting Blood Browser through the `bloodwright-core` Playwright adapter keeps the existing test runner, reporting, tracing, fixtures, and selectors while changing the Chromium launch engine.

`bloodwright-core` 0.1.0 peer-requires Playwright `^1.66.1`, so the storefront workspace resolves nested Playwright 1.66.1 while the repository root remains on Playwright 1.62.1. Chromium installation must therefore run from `apps/customer_storefront` to install the matching Chromium revision (1260).

## Decision
1. Default customer storefront E2E tests to Blood Browser through `bloodwright-core/test` and `@context-dot-dev/blood-browser` 0.1.13 in `apps/customer_storefront/playwright.config.ts`.
2. Provide `BLOODWRIGHT_ENGINE=chromium` as the rollback mode for Blood-supported suites.
3. Keep three suites on stock `@playwright/test` / Chromium with inline rationale comments:
   - `checkout-mutation.spec.ts` — live Supabase order mutation flow is not yet qualified on Blood Browser (split from `checkout.spec.ts`).
   - `delivery-skip-link.spec.ts` — Blood Browser 0.1.13 still does not focus `#main-content` after skip-link activation.
   - `seo-response-contract.spec.ts` — launches stock Chromium directly and requires seeded catalog fixtures.
   (Updated 2026-12-30 on `0.1.13`: `commerce-surfaces.spec.ts` and `visual-audit.spec.ts` passed parity without full-page screenshot OOM/crashes and moved to `bloodwright-core/test`; `auth-boundary.spec.ts` passed homepage auth-leak and profile initialization checks on both Blood Browser and Chromium after removing eager `GoTrueClient` client-graph imports, and moved to `bloodwright-core/test`; mocked/non-mutating tests in `checkout.spec.ts` passed 5/5 on Blood Browser and moved to `bloodwright-core/test`, while the live Supabase order mutation moved to Chromium-only `checkout-mutation.spec.ts`.)
4. New E2E specs import from `bloodwright-core/test` by default. Auth, credentials, and Supabase mutation/checkout flows remain Chromium-only unless Blood Browser is explicitly qualified for them; mutations stay restricted to test project `grxxenvdhfwzafzyykgo` with the existing preflight guard.
5. Install Chromium from `apps/customer_storefront` in CI and local setup (`npx playwright install chromium`).

## Consequences
- Local qualification against the production build matched the stock Playwright baseline (60 passed, 14 skipped, 5 pre-existing fixture failures) and passed `storefront-evidence` 8/8 under Blood Browser; PR #696 CI passed including `E2E Tests`.
- Blood Browser 0.1.12 remains unsuitable for auth/credential flows and has page-memory limits on full-page screenshots; those suites stay on Chromium until re-qualified.
- The storefront workspace carries its own nested Playwright 1.66.1 and Chromium revision requirement; using the repository-root Playwright version for browser installation is insufficient.
- Revisit the Chromium exceptions when newer Blood Browser releases address focus, page-memory, or auth/TLS qualification gaps, and update this ADR and the inline rationale comments if a suite moves.

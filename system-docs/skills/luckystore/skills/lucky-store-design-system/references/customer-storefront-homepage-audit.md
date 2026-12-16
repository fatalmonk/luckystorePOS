# Customer Storefront Homepage Audit Reference

**Created:** 2026-07-21 during homepage analysis session.

## Homepage Component Hierarchy

```
page.tsx (Server)
  └── HomeShell.tsx (Server)
        ├── Header.tsx (Client) — sticky search bar + conditional filters
        ├── HeroBanner.tsx (Client) — 4-slide carousel, auto-rotate, swipe
        ├── Trust Micro-Bar (inline) — Free Delivery / Since 1947 / COD
        ├── FlashSaleStrip.tsx (Client) — HIDDEN unless endTime prop passed
        ├── ThemedShortcuts.tsx (Client) — CATEGORY_GROUPS-driven quick picks
        ├── PromoGrid.tsx (Server) — 1 large + 2 small promo cards
        ├── HomeSectionsClient.tsx (Client) — "Hot Deals" + "Best Sellers" carousels
        │     └── ProductCarousel.tsx (Client) → ProductCard.tsx (Client)
        └── Bento Trust Section (inline) — Same info as micro-bar + CTA
  ├── BottomNav.tsx (Client)
  └── WhatsAppFloat.tsx (Client)
```

## Known Issues Found During Audit

### P0 — Brand Violations
1. **ProductCard.tsx:220-222** — Brand badges use banned colors:
   - `bg-blue-100 text-blue-700` for Polar
   - `bg-red-100 text-red-700` for Igloo
   - `bg-green-100 text-green-700` for Savoy
   Fix: Use warm-token combos like `bg-warm-accent-muted text-warm-fg`

2. **PriceDisplay.tsx** — Uses `text-gray-900`, `text-gray-500`, `bg-green-100 text-green-800`. Gray/green banned.

### P1 — SPA State Destruction
3. **CategorySwimlanes.tsx:53** — `window.location.pathname` in client component causes full page reload. Use `usePathname()` from `next/navigation`.

### P1 — Invalid HTML
4. **HeroBanner.tsx:116-145** — `<link rel="preload">` inside `<picture>` is invalid HTML. Preload links belong in `<head>`. Remove these — `page.tsx` already handles preload correctly.

### P2 — Dead Code
5. **FlashSaleStrip.tsx** — Called without `endTime` prop in HomeShell.tsx, so it always returns `null`. Either wire it to config or remove.

### P2 — Token Drift
6. **PromoBanner.tsx:127** — `hover:bg-stone-800` (stone not in warm system)
7. **PromoBanner.tsx:128** — `hover:bg-gray-100` (gray banned)
8. **tokens.css:12** — `--color-dim: #6B6B6B` should be `#78716c`

### P2 — Redundancy
9. **Trust section duplicated** — Micro-bar (lines 78-95) and Bento section (lines 103-163) convey identical info. Consider consolidating into one meaningful block.

## Data Flow

- `fetchProducts()` in `products.ts` calls `search_items_pos` RPC with `p_limit`
- `p_limit: 200` was a band-aid for `fetchProductById` — loads 200 items to find one
- Homepage gets all products, then filters client-side for deals/bestsellers
- `MAX_SECTION_ITEMS = 8` limits carousel length

## Quick Fixes Checklist

When auditing the storefront homepage, run this grep for common violations:

```bash
# Banned colors
grep -rn "blue-100\|blue-700\|green-100\|green-700\|red-100\|red-700\|stone-800\|gray-100\|slate-" apps/customer_storefront/app/components/

# window.location in client components
grep -rn "window\.location\.href\|window\.location\.pathname" apps/customer_storefront/app/

# Invalid preload links inside body
grep -rn "rel=\"preload\"" apps/customer_storefront/app/components/

# Missing endTime on FlashSaleStrip
grep -rn "FlashSaleStrip" apps/customer_storefront/app/components/HomeShell.tsx
```

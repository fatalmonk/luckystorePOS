# Stone/Gray → Warm Token Migration (Customer Storefront)

## Context
`apps/customer_storefront` uses Tailwind's default `stone-*`, `gray-*`, and `bg-white` classes extensively. The design system defines `warm-*` tokens in `tailwind.config.js` mapped to CSS custom properties from `tokens.css`. Migrating to `warm-*` tokens ensures brand consistency (Deep Night & Saffron palette) and enables future theme switching.

## Mapping Table

| Old Class | New Class | Notes |
|-----------|-----------|-------|
| `bg-white` | `bg-warm-surface` | Cards, panels, header bar |
| `bg-stone-50` | `bg-warm-bg` | Page backgrounds, hover states |
| `bg-stone-50/40` | `bg-warm-bg/40` | Image container backgrounds |
| `bg-stone-100` | `bg-warm-border-light` | Skeleton placeholders |
| `text-stone-900` / `text-stone-950` | `text-warm-fg` | Primary text, headings, prices |
| `text-stone-800` | `text-warm-fg` | Product names |
| `text-stone-700` | `text-warm-muted` | Secondary text |
| `text-stone-400` | `text-warm-muted` | Muted text, icons |
| `text-stone-300` | `text-warm-dim` | Dim text (unit prices) |
| `text-stone-100` | `text-warm-surface/90` | Light text on dark backgrounds |
| `text-gray-500` | `text-warm-muted` | Empty states, "no products found" |
| `text-charcoal` | `text-warm-fg` | Custom class used in HomeShell trust section |
| `text-warm-grey` | `text-warm-muted` | Custom class used in HomeShell trust section |
| `border-stone-200` | `border-warm-border` | Card borders, wishlist button borders |
| `border-stone-200/60` | `border-warm-border` | Card borders with opacity |
| `border-stone-200/50` | `border-warm-border/50` | Promo card borders |
| `border-stone-200/40` | `border-warm-border/40` | Hero banner borders |
| `border-stone-100` | `border-warm-border-light` | Image container bottom borders |
| `hover:border-stone-300` | `hover:border-warm-border` | Card hover borders |
| `hover:bg-stone-50` | `hover:bg-warm-bg` | Pill/button hover states |
| `shadow-sm` | `shadow-warm-sm` | Card rest shadows |
| `shadow-md` | `shadow-warm-md` | Card hover shadows |
| `disabled:border-stone-200` | `disabled:border-warm-border` | Disabled button borders |
| `disabled:text-stone-300` | `disabled:text-warm-muted` | Disabled button text |
| `disabled:hover:bg-white` | `disabled:hover:bg-warm-surface` | Disabled button hover |
| `from-stone-950/80` | `from-warm-fg/80` | Hero overlay gradients |
| `via-stone-950/40` | `via-warm-fg/40` | Hero overlay gradients |
| `from-stone-900/70` | `from-warm-fg/70` | Promo card overlays |
| `via-stone-900/30` | `via-warm-fg/30` | Promo card overlays |
| `from-stone-900/60` | `from-warm-fg/60` | Small promo card overlays |
| `via-stone-900/20` | `via-warm-fg/20` | Small promo card overlays |
| `bg-stone-950` | `bg-warm-fg` | CTA button backgrounds |
| `text-stone-950` | `text-warm-fg` | CTA button text |
| `hover:bg-stone-900` | `hover:bg-warm-fg/90` | CTA button hover |
| `bg-stone-950/10` | `bg-warm-fg/10` | Badge backgrounds |
| `bg-white/10` | `bg-warm-surface/10` | Decorative blobs |
| `bg-white/20` | `bg-warm-surface/20` | Badge backgrounds on images |
| `bg-black/5` | `bg-warm-fg/5` | Decorative blobs |
| `text-white` | `text-warm-surface` | Text on dark backgrounds |
| `text-stone-100/90` | `text-warm-surface/90` | Subtitle text on images |
| `text-stone-700/90` | `text-warm-muted` | Subtitle text on gradient |
| `bg-yellow-400` | `bg-warm-accent` | Featured deal badge |
| `text-yellow-300` | `text-warm-accent` | CTA text on dark promo cards |
| `hover:text-yellow-200` | `hover:text-warm-accent-hover` | CTA hover on dark promo cards |
| `text-stone-700` | `text-warm-muted` | CTA text on light promo cards |
| `hover:text-stone-900` | `hover:text-warm-fg` | CTA hover on light promo cards |
| `shadow-[0_2px_8px_rgba(28,25,23,0.06)]` | `shadow-warm-sm` | Wishlist button shadow |

## Components Touched (Session Reference)

| Component | Path | Changes |
|-----------|------|---------|
| HeroBanner | `app/components/updated/HeroBanner.tsx` | Full rewrite: stone → warm, shadow → shadow-warm, brand gradient default |
| PromoGrid | `app/components/updated/PromoGrid.tsx` | Full rewrite: stone/yellow → warm, shadow → shadow-warm, skeleton bg |
| ProductCard | `app/components/ProductCard.tsx` | 12 patches: bg-white → bg-warm-surface, stone → warm, shadow → shadow-warm, disabled states |
| HomeShell | `app/components/HomeShell.tsx` | Trust section: text-charcoal → text-warm-fg, text-warm-grey → text-warm-muted, bg-white → bg-warm-surface, shadow → shadow-warm |
| Header (updated) | `app/components/updated/Header.tsx` | bg-white → bg-warm-surface, hover:bg-stone-50 → hover:bg-warm-bg, shadow → shadow-warm |
| CategorySwimlanes | `app/components/CategorySwimlanes.tsx` | text-gray-500 → text-warm-muted |

## Verification

```bash
cd apps/customer_storefront
# Check for remaining stone/gray leakage
grep -roiE 'stone-[0-9]+|gray-[0-9]+|bg-white(?!\/)' app --include='*.tsx' --include='*.css' | grep -v '\.next' | grep -v 'node_modules'
# Check for remaining raw shadow-sm/md (not shadow-warm)
grep -roiE 'shadow-sm(?!-warm)|shadow-md(?!-warm)' app --include='*.tsx' | grep -v '\.next'
# Build
rm -rf .next node_modules/.cache && npm run build
```

Expected: zero hits for stone/gray leakage in component files. Some `bg-white` may remain in utility/icon components where it's intentional.

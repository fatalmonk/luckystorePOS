# Customer Storefront Homepage Patterns

## Visual Category Grid (Shwapno-style icon grid)

When replacing a text-heavy category list with a compact icon grid on the homepage:

### Data flow
- Fetch `categories` in the async server page (`page.tsx`) alongside products:
  ```tsx
  const [{ products }, categories] = await Promise.all([
    fetchProducts(),
    fetchCategories()
  ]);
  return <HomeShell products={products} categories={categories} />;
  ```
- Pass categories through `HomeShell` props to a server-rendered grid component.
- Filter to top N slugs that exist in DB — only render real categories, no empty cells.

### Grid design spec
- Layout: `grid-cols-4 sm:grid-cols-5 lg:grid-cols-6` with `gap-3`
- Each cell: `rounded-2xl`, soft gradient background, white icon badge circle, 10px label
- Icon: `CategoryIcon` component with `size={22}` inside a `w-10 h-10` white circle
- Gradient palette cycles through: `amber-100 → orange-50`, `stone-100 → stone-50`, `emerald-100 → green-50`, `sky-100 → blue-50`, `rose-100 → pink-50`, `violet-100 → purple-50`, `teal-100 → cyan-50`, `lime-100 → yellow-50`
- Hover: `hover:shadow-md active:scale-[0.97]`
- Link directly to `/category/[slug]` using `Link` from `next/link`
- Section header: "Browse Categories" + "See all →" link to `/category`

### Implementation checklist
- [ ] Server page fetches `categories` alongside `products`
- [ ] `HomeShell` accepts and passes `categories` prop
- [ ] Grid component filters to real DB categories only
- [ ] Gradient classes cycle via modulo (`gradients[i % gradients.length]`)
- [ ] Build passes with no new `'use client'` directive
- [ ] No empty cells rendered for missing slugs

---

## Homepage Filter Placement

When filters (price, availability, sort) should appear on category/search pages but NOT the homepage:

### Pattern: path-gated null render
In the filter component (`HeaderFilters.tsx` or equivalent):
```tsx
const isFilterPage = pathname.startsWith('/category');
if (!isFilterPage) return null;
```

### Why this pattern
- Keeps the component in the header strip inside `<Suspense>` so it works on category pages without changing header code
- All filter logic (URL params, dropdowns, clear-all) stays unchanged
- No layout shifts between pages — the space collapses cleanly when filters are absent

### Verification
- Homepage header strip shows only theme pills (Deals, Best Sellers, etc.)
- `/category` and `/category/[slug]` show all filter dropdowns functioning correctly
- No console errors from missing `searchParams` on homepage

---

## Homepage Header Strip (Clean Slate)

After homepage polish iterations, the header strip below the main nav bar is intentionally minimal on the homepage:

### What renders on homepage
Nothing — the strip is empty/clean.

### What renders on `/category/*` pages
- Deals pill → `/category?theme=deals`
- Best Sellers pill → `/category?theme=bestsellers`
- Price / Availability / Sort By filter dropdowns (via `HeaderFilters`)

### Gating pattern
Use `usePathname()` from `next/navigation` inside the header component:
```tsx
const pathname = usePathname();
const isFilterPage = pathname?.startsWith('/category') ?? false;
```

Then gate all pills and filters:
```tsx
{isFilterPage && (
  <>
    <Link href="/category?theme=deals">Deals</Link>
    <Link href="/category?theme=bestsellers">Best Sellers</Link>
    <HeaderFilters />
  </>
)}
```

### Why clean homepage header
- Homepage is for discovery (hero → categories → promos → products)
- Filters and theme pills belong on category/search result pages where they have actual product lists to filter
- Removing the delivery tagline avoids redundant info (already in hero + trust section)

---

## Component ordering on homepage

Typical homepage section order after conversion-UX polish:
1. **HeroBanner** — brand + delivery promise + CTA
2. **FlashSaleStrip** — urgency (data-driven, hides when no `endTime`)
3. **VisualCategoryGrid** — category icon grid (Shwapno-style)
4. **PromoGrid** — large + small promo cards
5. **HomeSectionsClient** — product carousels (Popular, Deals, Best Sellers)
6. **Trust section** — delivery, COD, freshness, heritage cards

### ThemedShortcuts (Quick Picks) — Data-Driven from CATEGORY_GROUPS

The `ThemedShortcuts` component is now driven by `CATEGORY_GROUPS` from `../lib/types.ts` instead of hardcoded theme-based shortcuts. This keeps it always in sync with actual category groups.

```tsx
import { CATEGORY_GROUPS } from '../lib/types';

{CATEGORY_GROUPS.map((group) => (
  <Link key={group.slug} href={`/category/${group.slug}`} ...>
    <span>{group.emoji}</span>
    <span>{group.label}</span>
  </Link>
))}
```

Each chip shows the group's emoji + label and links to `/category/{slug}` (the group page with swimlanes). All 8 groups render: Snacks, Cooking Needs, Dairy & Eggs, Personal Care, Baby Care, Electronics, Baking Needs, Packaged Food.

### Key rules
- Keep the category grid ABOVE promo banners so users can navigate before hitting promotions
- Product carousels come AFTER the grid + promos so the page has a natural browse → discover → products flow
- Trust section at the bottom provides social proof before the user scrolls off
- **ThemedShortcuts uses `CATEGORY_GROUPS` directly** — no hardcoded shortcuts. Adding a category group to `types.ts` automatically adds it to Quick Picks.

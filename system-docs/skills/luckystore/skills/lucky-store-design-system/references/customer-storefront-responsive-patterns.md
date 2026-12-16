# Customer Storefront Responsive UI Patterns

**Discovered:** 2026-06-15 while fixing homepage breakpoints in `apps/customer_storefront`.

## App Context

- **Path prefix when CWD is repo root:** `apps/customer_storefront/app/...`
- **Path prefix when CWD is app root:** `app/...`
- The storefront is mobile-first but often viewed on desktop. Every scrollable section should gracefully expand or stay as a carousel.

## Patterns That Work

### 1. Category Pills — Always Carousel (No Desktop Wrap)

Do NOT let pills wrap on desktop (`lg:flex-wrap`) unless the design explicitly asks for a grid. Users complained pills "pop out of the carousel" and consume too much vertical space on iPad Pro/desktop.

```tsx
// ✅ Single horizontal line on ALL breakpoints
<div className="flex gap-2 overflow-x-auto scrollbar-hide scroll-edge-mask py-2">
  {categories.map(...)}
</div>

// ❌ Never add: lg:flex-wrap lg:overflow-x-visible lg:mask-none
```

- Use `scroll-edge-mask` for horizontal fade.
- Keep pills `min-h-[44px]`.
- If you need more space, shrink pill padding/emoji size rather than wrapping.

### 2. Filter Sidebar Category Chips — Horizontal Scroll Instead of Stacked Text

Replacing a vertical text list with horizontal emoji+name chips in an accordion saves ~60% vertical space and reduces visual fatigue.

```tsx
// Inside FilterSidebar AccordionSection "Category"
<div className="flex gap-2 overflow-x-auto scrollbar-hide scroll-edge-mask py-1">
  {categories.map((cat) => (
    <button
      key={cat.id}
      onClick={() => handleCategoryChange(cat.slug)}
      className={`flex flex-col items-center justify-center flex-shrink-0 w-[72px] min-h-[68px] rounded-xl text-[11px] font-semibold transition-all press-feedback ${
        isActive ? 'bg-[#1c1917] text-[#ffe302] shadow-sm' : 'bg-[#f5f5f4] text-[#44403c] hover:bg-[#e7e5e4]'
      }`}
    >
      <span className="text-lg mb-0.5">{cat.emoji}</span>
      <span className="leading-tight text-center px-1 line-clamp-2">{cat.name}</span>
    </button>
  ))}
</div>
```

- Active state: `#ffe302` text on `#1c1917` bg (consistent with pill active state).
- Two-line clamp handles longer Bangla category names.
- Works inside both desktop sidebar and mobile bottom sheet.

### 3. Compact Product Cards for Dense Grids

When the goal is "show more products on screen", shrink the card footprint rather than adding columns (which can look sparse on tablet). Target sizes for `grid-cols-2 sm:grid-cols-3 lg:grid-cols-4`:

| Element | Default | Compact |
|---------|---------|---------|
| Image height | `h-36 sm:h-40 lg:h-44` | `h-28 sm:h-32 lg:h-36` |
| Content padding | `p-2.5 sm:p-3` | `p-2 sm:p-2.5` |
| Price (taka) | `text-2xl` | `text-xl` |
| Price (paisa) | `text-sm` | `text-xs` |
| Product name | `text-sm min-h-[2.5em]` | `text-xs min-h-[2.2em]` |
| Unit label | `text-[11px]` | `text-[10px]` |
| Qty buttons | `w-11 h-11` | `w-9 h-9` |
| Add button | `h-11` | `h-9` |

Also update `sizes` to match breakpoint:
```tsx
sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
```

### 4. Section Grouping — Card Containers + Increased Vertical Spacing

To prevent "wall of text/images" effect between carousels:

1. Wrap each carousel section in a card container:
```tsx
<section>
  <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#e7e5e4]/60 shadow-sm">
    <h2 className="text-lg font-bold mb-4">{title}</h2>
    <ProductCarousel ... />
  </div>
</section>
```

2. Increase parent spacing between sections (`space-y-8` instead of `space-y-6`).

3. Result: ~32px gap between white cards on cream `#faf8f5` background creates clear visual grouping without heavy borders.

### 5. Hero Banner — Flush Inside Container Padding

Avoid `mx-4` on hero inside a page that already has `p-4 sm:p-6`. It creates misalignment and potential overflow on large screens.

```tsx
<section className="my-2 rounded-xl overflow-hidden relative h-32 sm:h-40 ...">
```

No horizontal margin. Let the parent container control padding.

### 6. Promo Grid — Mobile Carousel, Desktop Grid

Use `md:grid` with snap scrolling on mobile. Don't hardcode `w-[85vw]` on desktop.

```tsx
<div className="flex md:grid md:grid-cols-3 gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory scrollbar-hide scroll-edge-mask">
  <Link className="snap-start md:w-auto md:max-w-none md:col-span-2 ...">
```

### 7. Product Carousel — Responsive Card Widths

Don't lock cards to one narrow width. Scale up on larger screens.

```tsx
<div className="w-40 sm:w-44 md:w-48 lg:w-52 flex-shrink-0 snap-start">
  <ProductCard ... />
</div>
```

### 8. Social Carousel — Same Idea

```tsx
<div className="h-80 w-44 sm:w-48 md:w-52 flex-shrink-0 snap-start ...">
```

### 9. Container Padding — Don't Double Up

If `HomeShell` wraps content in:
```tsx
<main className="..."><div className="p-4 sm:p-6 lg:p-8 ...">{children}</div></main>
```

then child sections should NOT also add `px-4 sm:px-6`. Pass a `flush` prop or remove section horizontal padding inside the shell.

## Common Anti-Patterns

- `lg:flex-wrap lg:overflow-x-visible` on pill containers → causes desktop wrapping.
- Hardcoded `vw` widths on desktop promo cards → breaks grid alignment.
- Fixed `w-40` or `w-48` cards on all breakpoints → wastes desktop space.
- Mixing `mx-4` inside a padded container → misaligned edges.

## Verification

After changing breakpoints, run:
```bash
npm run build
```

Then visually check:
- 375px (mobile)
- 768px (tablet)
- 1440px (desktop)
- 1920px (large desktop)

## File Locations

- Home page shell: `app/components/HomeShell.tsx`
- Hero: `app/components/HeroBanner.tsx`
- Pills: `app/components/CategoryGrid.tsx`
- Promos: `app/components/PromoGrid.tsx`
- Product carousel: `app/components/ProductCarousel.tsx`
- Social carousel: `app/components/SocialCarousel.tsx`

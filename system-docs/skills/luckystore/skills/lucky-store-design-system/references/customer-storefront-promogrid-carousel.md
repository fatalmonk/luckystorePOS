# Customer Storefront — PromoGrid Mobile Carousel

## Layout

PromoGrid renders all promo cards (large + small) in a single horizontal carousel on mobile, and a 2-column grid on desktop.

| Breakpoint | Layout | Card Width | Card Height |
|-----------|--------|-----------|-------------|
| Mobile (<768px) | `flex` carousel, `snap-x snap-mandatory` | `w-[80vw] max-w-[340px]` | `h-40` (all cards uniform) |
| Desktop (≥768px) | `md:grid md:grid-cols-12` | `md:col-span-6` (large), `md:col-span-3` (small) | `md:h-60` |

## Implementation

```tsx
const allPromos = [largePromo, ...smallPromos];

<div className="flex md:grid md:grid-cols-12 gap-4 overflow-x-auto md:overflow-visible snap-x snap-mandatory scrollbar-hide scroll-edge-mask pb-1">
  {allPromos.map((promo, i) => {
    const isLarge = i === 0;
    return (
      <Link
        key={promo.id}
        href={promo.ctaHref}
        className={`relative flex-shrink-0 snap-start w-[80vw] max-w-[340px] md:w-auto md:max-w-none ... ${
          isLarge ? 'md:col-span-6 h-40 md:h-60' : 'md:col-span-3 h-40 md:h-60'
        }`}
      >
        ...
      </Link>
    );
  })}
</div>
```

## Key Rules

- **All cards same height on mobile** — `h-40` for both large and small. No vertical stacking.
- **`flex md:grid`** — the breakpoint switch. Mobile gets carousel, desktop gets grid.
- **`snap-x snap-mandatory`** — smooth snap scrolling on mobile.
- **`scrollbar-hide scroll-edge-mask`** — clean scroll UX with fade edges.
- **`flex-shrink-0 snap-start`** — each card is a snap point.
- **Desktop columns**: large card spans 6/12, each small card spans 3/12 (side by side).

## Pitfalls

- **DON'T use different heights for large vs small cards on mobile** — they must be uniform in the carousel.
- **DON'T use `grid` on mobile** — the carousel needs `flex` for horizontal scroll.
- **DON'T forget `md:overflow-visible`** — carousel scroll must be hidden on desktop where grid handles layout.

## Overlay & Text Color

Promo cards use dark gradient overlays over background images to ensure text legibility:

| Card | Overlay Gradient |
|------|-----------------|
| Large | `from-warm-fg/85 via-warm-fg/50 to-warm-fg/20` |
| Small | `from-warm-fg/80 via-warm-fg/40 to-warm-fg/15` |

Text sits on top of the dark overlay:
- **Title**: `text-warm-surface drop-shadow-md` (white with shadow halo)
- **Subtitle**: `text-warm-surface/90 drop-shadow`
- **CTA (large card)**: `bg-warm-surface text-warm-fg` (white pill, dark text)
- **CTA (small card)**: `text-warm-accent` (saffron, no background pill)

The `drop-shadow-md` on titles ensures legibility even over lighter parts of the background image. The overlay must NOT fade to `to-transparent` — always end with at least `to-warm-fg/15` so light image areas still get enough darkening.

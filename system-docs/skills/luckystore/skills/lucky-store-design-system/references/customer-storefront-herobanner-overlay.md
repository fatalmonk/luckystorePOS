# Customer Storefront — HeroBanner Overlay, Text Colors & Slideshow

## Slideshow Pattern

The HeroBanner now accepts a `slides` array instead of single `title`/`subtitle`/`bgImage` props:

```tsx
interface Slide {
  image: string;
  title: string;
  subtitle: string;
  badge?: string;
  ctaText?: string;
  ctaHref?: string;
}

interface HeroBannerProps {
  slides: Slide[];
  bgGradient?: string;
}
```

**Auto-rotation**: 5-second interval via `useEffect` + `setInterval`. Crossfade via `fading` state — sets opacity to 0 for 300ms, swaps `current` index, then fades back in.

**Swipe navigation**: Touch handlers (`onTouchStart`/`onTouchEnd`) track horizontal swipe distance. Swipe left → next slide, swipe right → previous. 50px threshold prevents accidental triggers. Uses `useRef` for touch coordinates to avoid re-renders.

**Dot indicators**: rendered at `bottom-3 left-1/2 -translate-x-1/2`. Active dot is `bg-warm-fg w-5`, inactive dots are `bg-warm-fg/30 w-2 h-2`. All dots are buttons with `aria-label`.

**Image rendering**: all slides render simultaneously with `opacity-0`/`opacity-100` toggled by `current` index. Only the first slide gets `priority` for LCP.

**Category pages**: pass a single-element `slides` array — no rotation, no dots, no swipe.

## Overlay Strategy

The HeroBanner supports two modes: gradient-only (no image) and image-backed. The overlay gradient is the key to text legibility.

### Image-Backed Mode (hasBgImage = true)

**Light overlay** — white gradient for dark text legibility:

```tsx
<div className="absolute inset-0 bg-gradient-to-r from-warm-surface/90 via-warm-surface/60 to-warm-surface/20 z-[1]" />
```

This creates a white wash over the image, strongest on the left (where text sits), fading to nearly transparent on the right.

### Text Colors (on light overlay)

| Element | Class | Color |
|---------|-------|-------|
| Title | `text-[#4a3728]` | Warm dark brown |
| Subtitle | `text-[#4a3728]/75` | Warm dark brown, 75% opacity |
| Badge | `text-warm-fg bg-warm-fg/10` | Dark text on subtle dark bg |
| CTA Button | `bg-warm-fg text-warm-surface` | Black pill, white text |

### Gradient-Only Mode (no bgImage)

Uses the `bgGradient` prop (default: saffron gradient). Text is `text-warm-fg` (dark).

## Color Iteration History

The hero text color went through several iterations before settling on `#4a3728`:

1. **White** (`text-warm-surface`) — clean but generic, felt like every other grocery app
2. **Saffron** (`text-warm-accent`) — brand color but invisible over light image areas
3. **Black** (`text-warm-fg`) — too harsh, no warmth
4. **Dark brown** (`text-[#4a3728]`) — warm, premium, legible over the light overlay

## Pitfalls

- **DON'T use dark overlay with dark text** — invisible. If text is dark, overlay must be light.
- **DON'T use saffron text over images** — `#f0c444` has poor contrast against most photo backgrounds.
- **DON'T use `to-transparent` in the overlay gradient** — light image areas will show through and make text unreadable. Always end with at least `to-warm-surface/20`.
- **DON'T use `drop-shadow-md` with dark text on light overlay** — unnecessary and creates a muddy halo. Drop shadows are for white text on dark overlays (PromoGrid pattern).

## Layout Alignment (Left vs Right — Image Dependent)

The text alignment is **NOT fixed** — it depends on which side of the generated banner image has the clean/negative space. Match the text side to the empty side of the image.

### Left-Aligned (current default as of 2026-07)

Generated banner images place products on the RIGHT and leave a clean cream canvas on the LEFT. Text goes on the left:

```tsx
<div className="relative z-10 max-w-lg mr-auto text-left">
```

The overlay gradient `from-warm-surface/90 via-warm-surface/60 to-warm-surface/20` is darkest on the left — this pairs naturally with left-aligned text. No gradient change needed.

### Right-Aligned (legacy)

Older banner images had the focal point on the left, so text was right-aligned:

```tsx
<div className="relative z-10 max-w-lg ml-auto text-right">
```

### Flip Checklist (when switching alignment)

1. Swap `ml-auto` ↔ `mr-auto`
2. Swap `text-right` ↔ `text-left`
3. Update the comment ("right aligned" ↔ "left aligned")
4. The overlay gradient already goes dark-left → light-right, so it works for both without change
5. Run `rm -rf .next && npm run build` — stale `.next` cache can cause fake `PageNotFoundError`

### Pitfall

**DON'T hardcode one alignment in the component if banner images may come from different sources.** The component currently has alignment baked in. If a mix of left-empty and right-empty images is used, the component needs an `align` prop. For now, standardize all generated banners on left-empty (products on right) and use left-aligned text.

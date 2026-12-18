# Customer Storefront — Mobile Nav Bar Proportions

## Header Pill

The header is a floating rounded pill (`rounded-full`) with a warm surface background and subtle shadow.

| Breakpoint | Pill Height | Horizontal Padding | Gap |
|-----------|-------------|-------------------|-----|
| Mobile (<640px) | `h-[52px]` | `px-3` | `gap-0.5` |
| sm+ (≥640px) | `h-[56px]` | `px-5` | `gap-1.5` |

Header wrapper: `pt-2 pb-0` (was `pt-3 pb-1`). The pill sits flush at the bottom of the header wrapper.

## Logo — Responsive Sizing

| Element | Mobile | sm+ |
|---------|--------|-----|
| Wordmark "LUCKY STORE" | `text-sm` | `text-lg` |
| Yellow dot | `w-1.5 h-1.5` | `w-2 h-2` |
| "1947" year | `hidden` | `sm:inline` |

Hiding "1947" on mobile saves ~30px horizontal space for action buttons.

## Action Buttons

| Element | Mobile | sm+ |
|---------|--------|-----|
| Search icon button | `w-9 h-9`, icon `size={16}` | `w-10 h-10` |
| Sign In button | `min-h-[36px] px-2 py-1.5`, icon `size={14}` | `min-h-[40px] px-3` |
| Wishlist button | `w-9 h-9`, icon `size={16}` | `w-10 h-10` |
| Wishlist badge | `min-w-[16px] h-[16px] text-[8px] top-0 right-0` | same |

## Search Input (Desktop Only)

- Input: `h-9 pl-3.5 pr-10` (was `h-10 pl-4 pr-11`)
- Submit button: `h-7 w-7` (was `h-8 w-8`)

## Bottom Nav

| Property | Old | New |
|----------|-----|-----|
| Height | `h-[64px]` | `h-[60px]` |
| Background | `glass` (CSS class) | `bg-warm-surface/95 backdrop-blur-xl` |
| Border | `border-t` (full opacity) | `border-t border-warm-border/40` |

The softer border and explicit backdrop-blur create a more refined glass effect.

## CSS Token Sync

These CSS custom properties in `tokens.css` MUST stay in sync with component heights:

```css
--header-h: 68px;   /* 52px pill + 2px pt + 14px category strip (when visible) */
--bottom-h: 60px;   /* matches BottomNav height */
```

Body padding: `pb-[60px]` in both `layout.tsx` and `globals.css`.

## Cart Pill Position

The floating cart summary pill sits above the bottom nav:

```tsx
className="fixed bottom-[72px] ..."  // 60px nav + 12px gap
```

When bottom nav height changes, update this offset.

## Category Pills Strip

Only rendered on `/category/*` pages (gated by `usePathname()`). Not shown on homepage.

```tsx
const isFilterPage = pathname?.startsWith('/category') ?? false;
// ...
{isFilterPage && (
  <div className="max-w-5xl mx-auto mt-2 px-2">
    <nav className="flex flex-nowrap items-center overflow-x-auto h-[38px] gap-1.5 scrollbar-hide py-0.5">
```

## Pitfalls

- **DON'T change component heights without updating CSS tokens** — `--header-h` and `--bottom-h` are used by other components for offset calculations.
- **DON'T change bottom nav height without updating body padding** — `pb-[60px]` in layout.tsx AND globals.css must match.
- **DON'T change bottom nav height without updating cart pill position** — `bottom-[72px]` = nav height + 12px gap.
- **DON'T show category pills on homepage** — gate with `usePathname()`.

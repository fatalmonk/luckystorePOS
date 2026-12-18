# Dark Theme Implementation — Customer Storefront

## Architecture

CSS custom properties swap via `[data-theme="dark"]` on `<html>`. All Tailwind `warm-*` classes automatically follow because they reference `var(--color-*)`. Components with hardcoded colors get dark variants via the same `data-theme` selector or Tailwind `dark:` prefix.

## Token Layer (`tokens.css`)

The `[data-theme="dark"]` block overrides every color token. Key design decisions:

- **Warm-dark palette**: `#1a1410` (paper), `#241e1a` (surface), `#f5f0eb` (foreground) — stays in the brown-warm family, not cold grays
- **Accent unchanged**: `#f0c444` saffron reads well on dark backgrounds
- **Semantic colors brightened**: success `#22c55e`, warning `#f59e0b`, danger `#f87171` — need higher luminance on dark
- **Shadows inverted**: drop saffron tints, use pure `rgba(0,0,0,α)` with higher alpha
- **`color-scheme: dark`**: makes native form controls adopt OS dark styling
- **Shimmer token-based**: `var(--color-surface)`/`var(--color-border)` instead of hardcoded hexes

## ThemeProvider

Client component at `app/components/providers/ThemeProvider.tsx`:
- Reads from `localStorage` → falls back to `prefers-color-scheme` → falls back to `'light'`
- Exposes `{ theme, setTheme, toggleTheme }` via context
- Listens for OS-level `prefers-color-scheme` changes (only auto-switches if no stored preference)
- Applies `theme-transitioning` class briefly during swap for smooth transition
- Prevents flash by not rendering until hydrated (`mounted` state)

## Flash Prevention

Inline `<script>` in `<head>` of `layout.tsx` that reads `localStorage` and sets `data-theme` before first paint:

```html
<script dangerouslySetInnerHTML={{ __html: `(function(){var t=localStorage.getItem('lucky-theme');if(!t){t=window.matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light';}if(t==='dark')document.documentElement.dataset.theme='dark';})();` }} />
```

**Critical**: `suppressHydrationWarning` must be on `<html>`, not just `<body>` — the script sets `data-theme` on `document.documentElement`.

## Theme Transition CSS

Scoped to avoid `*` wildcard performance hit on mobile:

```css
html.theme-transitioning,
html.theme-transitioning body,
html.theme-transitioning [class*="bg-"],
html.theme-transitioning [class*="border-"],
html.theme-transitioning [class*="text-"] {
  transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease !important;
}
```

If this causes jank on low-end devices, drop it — most dark mode toggles use instant swap.

## Component Fix Patterns

### Hardcoded `bg-white` → `bg-warm-surface`
Any component using literal `bg-white` will render as a bright white rectangle on dark backgrounds. Replace with `bg-warm-surface` which auto-adapts via token swap.

### Hardcoded `text-gray-*` → `text-warm-muted` or `text-warm-fg`
Gray text classes don't adapt. Map to warm tokens.

### Hardcoded `bg-black` overlays → `bg-warm-fg/50`
`bg-black` on dark backgrounds is invisible. Use `bg-warm-fg` with opacity — it adapts to both modes.

### Toast: `text-white` → `text-warm-bg`
In dark mode, `--color-foreground` becomes light (`#f5f0eb`), so `text-white` on `bg-warm-fg` becomes invisible. Use `text-warm-bg` which inverts correctly.

### Intentionally always-dark sections
Some sections are designed to always be dark regardless of theme:
- **Footer**: `bg-[#0B0B0D] text-white` — keep as-is
- **Header utility bar**: `bg-[#0B0B0D] text-white` — keep as-is
- **DealOfTheWeek gradient**: `from-warm-fg via-[#18171c] to-warm-fg` — keep as-is; only fix child elements
- **CampaignGrid overlays**: `from-black/80` — works on any background

### Brand colors to preserve
- **WhatsApp green** (`#25D366`): brand identity, not a theme color
- **Polar/Igloo/Savoy badge colors**: brand identities
- **Red semantic colors** (savings, wishlist heart): work in both modes

## Tailwind Config

Add `darkMode: 'selector'` to enable `dark:` prefix for one-off overrides:

```js
module.exports = {
  darkMode: 'selector',
  // ...
};
```

## Theme Toggle

Sun/Moon icon button in Header right-actions. Uses `useTheme()` hook:

```tsx
import { Sun, Moon } from '@phosphor-icons/react';
import { useTheme } from '../providers/ThemeProvider';

const { theme, toggleTheme } = useTheme();

<button onClick={toggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
  {theme === 'dark' ? <Sun weight="bold" size={20} /> : <Moon weight="bold" size={20} />}
</button>
```

## Execution Order

1. Add dark tokens to `tokens.css` (palette, shadows, glass, `color-scheme`)
2. Fix shimmer in `tokens.css` (token-based)
3. Add theme transition CSS to `globals.css`
4. Create `ThemeProvider` + flash-prevention script
5. Wire into `layout.tsx` (import, provider wrapping, flash script, `suppressHydrationWarning` on `<html>`)
6. Global sweeps: `bg-white` → `bg-warm-surface`, `text-gray-*` → `text-warm-*`, `border-gray-*` → `border-warm-border` (excluding `preview/`)
7. Targeted component fixes (DealOfTheWeek, DealCountdown, HeroBanner, PriceDisplay, CartSheet, CatalogLayout, Toast)
8. Add `darkMode: 'selector'` to Tailwind config
9. Add theme toggle to Header
10. Typecheck + verify

## Pitfalls

- **DON'T use `*` wildcard for theme transitions** — forces transition objects on every DOM element, causes jank on mobile. Scope to `[class*="bg-"]`, `[class*="border-"]`, `[class*="text-"]`.
- **DON'T forget `suppressHydrationWarning` on `<html>`** — the flash script sets `data-theme` on `document.documentElement`, React will complain about server/client mismatch.
- **DON'T change intentionally always-dark sections** — Footer, Header utility bar, DealOfTheWeek gradient, CampaignGrid overlays.
- **DON'T change brand identity colors** — WhatsApp green, Polar/Igloo/Savoy badges.
- **DON'T skip the global sweep** — component-by-component fixes miss files. Use `rg -l 'bg-white' --include '*.tsx' | grep -v preview/` to find all instances.
- **DON'T use `text-white` on `bg-warm-fg` in toasts** — in dark mode, `--color-foreground` becomes light, making white text invisible. Use `text-warm-bg` instead.

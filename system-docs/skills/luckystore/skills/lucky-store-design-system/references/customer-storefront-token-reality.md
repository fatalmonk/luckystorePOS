# Customer Storefront Token Reality Check

**Last updated:** 2026-07-27 after token alignment with design system v2.1.

## The Current State (as of 2026-07-27)

The customer_storefront `tailwind.config.js` maps `warm.*` to CSS custom properties from `tokens.css`. The `warm-*` Tailwind classes ARE valid.

### CSS Variables (current `app/tokens.css`):
```css
:root {
  --color-paper: #FDFBF7;
  --color-surface: #ffffff;
  --color-foreground: #0B0B0D;
  --color-muted: #6B6B6B;
  --color-dim: #9C958C;          /* Matches design system v2.1 */
  --color-border: #E8E4DC;
  --color-border-light: #F7F5F0; /* Was #FDFBF7 (invisible against paper) */
  --color-accent: #f0c444;       /* Brand Saffron */
  --color-accent-hover: #e0b434;
  --color-accent-ghost: rgba(240, 196, 68, 0.12); /* Was 0.08 */
  --color-accent-text: #0B0B0D;
  --color-accent-muted: #FFF8E1;
  --color-accent-dark: #e0b434;  /* Added — was missing, referenced in Tailwind config */
  --color-success: #16A34A;
  --color-danger: #E34234;
  --color-warning: #C79400;      /* Was #b45309 (orange-brown) */
  --color-warning-bg: rgba(199, 148, 0, 0.08);
  --radius-sm: 10px;
  --radius-md: 14px;
  --radius-lg: 18px;
  --radius-xl: 24px;
}
```

### ⚠️ `--color-dim` note
`--color-dim` is `#9C958C` (~2.5:1 on white) — this is the design system canonical value. It is intended for **decorative/incidental text only** (placeholders, metadata, hints), not body text. For readable secondary text, use `--color-muted` (`#6B6B6B`, 4.05:1) or `text-warm-muted`. Do NOT use `text-warm-dim` for any text that needs to be read.

### Valid Tailwind Classes (after config fix)
```tsx
// ✅ Valid — mapped in tailwind.config.js
bg-warm-bg                // var(--color-paper)
bg-warm-surface           // var(--color-surface)
text-warm-fg              // var(--color-foreground)
text-warm-muted           // var(--color-muted)
text-warm-dim             // var(--color-dim) — ⚠️ see drift note above
border-warm-border        // var(--color-border)
bg-warm-accent            // var(--color-accent)
bg-warm-accent-muted      // var(--color-accent-muted)
shadow-warm-sm            // var(--shadow-sm)
shadow-warm-md            // var(--shadow-md)

// ✅ Always valid (no config needed)
bg-[#faf8f5]
text-[#1c1917]
bg-[#dc5f3b]
text-[#78716c]
```

### ❌ BANNED in customer_storefront
- `blue-*`, `indigo-*`, `sky-*`, `cyan-*`, `navy-*`, `azure-*`, `royal-*`
- `green-*` (except `text-green-800` which is banned too)
- `red-*` for brand badges (use `bg-warm-danger-bg text-warm-danger`)
- `gray-*` / `stone-*` (except `text-[#78716c]` which is explicitly allowed)
- `hover:bg-stone-800`, `hover:bg-gray-100`
- `bg-white` → use `bg-warm-surface`
- `slate-*`

## Two-App Token System

| App | Token System |
|-----|-------------|
| `apps/admin_web` | Semantic (`bg-surface`, `text-text-primary`) |
| `apps/customer_storefront` | Warm (`bg-warm-bg`, `text-warm-fg`) |

## Always Check Before Writing

1. Read `apps/customer_storefront/tailwind.config.js` to confirm warm tokens are mapped
2. Read `apps/customer_storefront/app/tokens.css` to see current CSS variable values
3. Never assume PLAN.md tokens are implemented — they have been wrong before

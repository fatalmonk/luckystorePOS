# Customer Storefront Token Reality Check

**Last updated:** 2026-12-18 after read-only verification of the live storefront.

## The Current State (live storefront verification, 2026-12-18)

The customer_storefront `tailwind.config.js` maps `warm.*` to CSS custom properties from `tokens.css`. The `warm-*` Tailwind classes ARE valid.

### CSS Variables (live light theme):
```css
:root {
  --color-paper: #F6F3EC;
  --color-surface: #FFFDF8;
  --color-foreground: #0B0B0D;
  --color-muted: #525252;
  --color-dim: #B0A89E;          /* Verify per component before use */
  --color-border: #E1DACD;
  --color-border-light: #F7F5F0; /* Was #FDFBF7 (invisible against paper) */
  --color-accent: #f0c444;       /* Brand Saffron */
  --color-accent-hover: #e0b434;
  --color-accent-ghost: rgba(240, 196, 68, 0.12); /* Was 0.08 */
  --color-accent-text: #0B0B0D;
  --color-accent-muted: #FFF8E1;
  --color-accent-dark: #C79400;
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

### Live storefront dark theme

Verified dark values:

```css
--color-paper: #0F0F0F;
--color-surface: #121212;
--color-foreground: #F5F0EB;
--color-muted: #B0A89E;
--color-border: rgba(245, 240, 235, 0.12);
--color-success: #22C55E;
--color-danger: #F87171;
```

The live typography is **Manrope** for body/UI and **Bricolage Grotesque** for display headings.

### ⚠️ `--color-dim` note
`--color-dim` is `#B0A89E` in the verified dark theme and must be treated as **decorative/incidental text only** (placeholders, metadata, hints), not body text. For readable secondary text, use `--color-muted` / `text-warm-muted`. Do NOT use `text-warm-dim` for text that needs to be read.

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

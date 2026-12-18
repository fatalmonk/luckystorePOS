# Design System Preview Page Audit

The file `lucky-store-brand-guidelines/design-system-preview/index.html` is a standalone HTML page that documents the Lucky Store design system. It contains CSS token definitions in a `:root` block and then documents those same tokens in swatches, tables, and prose sections. These can drift apart over time.

## Audit Workflow

When asked to "polish" or "update" this file, systematically cross-reference every documented value against the actual CSS token definitions:

### 1. Palette Swatches
- Compare each swatch's documented hex/rgba against the `:root` CSS variable it references
- Common drift: old accent colors (`#ffe721`, `#ffe302`), old primary colors (`#0b4fd9` blue), old surface colors (`#faf8f5`, `#f5f3f0`)
- Current live customer storefront values (verified 2026-12-18):
  - `--color-paper`: `#F6F3EC`
  - `--color-surface`: `#FFFDF8`
  - `--color-surface-hover`: `#f5f2eb`
  - `--color-foreground`: `#0B0B0D`
  - `--color-muted`: `#525252`
  - `--color-dim`: `#B0A89E`
  - `--color-border`: `#E1DACD`
  - `--color-border-strong`: `#CDC8BC`
  - `--color-accent`: `#f0c444`
  - `--color-accent-hover`: `#e0b434`
  - `--color-accent-ghost`: `rgba(240, 196, 68, 0.12)`
  - `--color-accent-strong`: `rgba(240, 196, 68, 0.18)`
  - `--color-primary`: `#0B0B0D` (NOT blue `#0b4fd9`)
  - `--color-primary-hover`: `#1a1a1a`
  - `--color-primary-ghost`: `rgba(11, 11, 13, 0.12)`
  - `--color-primary-light`: `#F6F3EC`
  - `--color-success`: `#16A34A`
  - `--color-warning`: `#C79400`
  - `--color-danger`: `#E34234`
  - `--color-danger-bg`: `rgba(227, 66, 52, 0.07)` (NOT `rgba(220, 38, 38, 0.07)`)

### 2. Typography Table
- Compare documented font names against `--font-display`, `--font-body`, `--font-bengali`, `--font-mono`
- Current customer storefront: Manrope (body/UI), Bricolage Grotesque (display), Noto Sans Bengali (Bengali)
- Old drift: "Inter", "Hind Siliguri", "JetBrains Mono"
- Compare documented size values against `--text-h1` through `--text-xs` — these are `clamp()` expressions, not fixed px

### 3. Dark Mode Token Table
- Every row must match both the `:root` light value AND the `[data-theme="dark"]` override
- Common drift: old accent (`#ffe721`), old primary (`#0b4fd9`/`#4a8eff`), old success (`#0b4fd9`), old warning (`#8c4200`/`#f5b84e`), old danger (`#a32624`/`#f47c7a`)

### 4. Prose/Docs Section
- Color System paragraph: check hex codes match tokens
- Typography paragraph: check font names match tokens
- Accessibility contrast paragraph: check hex codes match tokens

### 5. Missing CSS Classes
- Scan HTML for class names used but not defined in the `<style>` block
- Common gaps: `.badge-paid`, `.metric-value.price`, `.thumb` (should be `.pos-thumb`)

### 6. HTML Class Name Mismatches
- Check that HTML class references match the actual CSS class names
- Common: `.thumb` used in HTML but CSS defines `.pos-thumb`

### 7. Dead CSS Blocks (customer_storefront only)
- Check `app/globals.css` for a stale `:root` block with hardcoded `--background: #faf8f5; --foreground: #1c1917;` — these values predate the v2.1 token system and conflict with `tokens.css`. Remove the entire block; `tokens.css` is the single source of truth.
- Check `app/tokens.css` for unused tokens (e.g. `--color-accent-olive`) and missing tokens referenced in `tailwind.config.js` (e.g. `--color-accent-dark`).
- Check for tokens that are identical to each other (e.g. `--color-dim` same as `--color-muted`) — they provide no visual distinction and should differ.
- Check for tokens that match the paper color (e.g. `--color-border-light` same as `--color-paper`) — borders become invisible.
- Check semantic token hues against the design system canonical (e.g. `--color-warning: #b45309` should be `#C79400`).
- Check ghost/overlay opacities (e.g. `--color-accent-ghost: 0.08` should be `0.12` for visible hover states).

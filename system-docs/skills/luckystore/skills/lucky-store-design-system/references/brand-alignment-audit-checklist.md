# Lucky Store Brand Alignment Audit Checklist

Reusable workflow for checking if any codebase/app aligns with the canonical brand guidelines.

## Canonical Brand (from `lucky-store-brand-guidelines/`)

| Token | Hex | Role |
|-------|-----|------|
| `paper` | `#FDFBF7` | Canvas / Background |
| `surface` | `#FFFFFF` | Primary Surface |
| `foreground` | `#0B0B0D` | Text Primary |
| `muted` | `#6B6B6B` | Text Secondary |
| `accent` | `#f0c444` | Brand Saffron |
| `accent-muted` | `#FFF8E1` | Soft yellow tints |
| `accent-dark` | `#C79400` | High-contrast text on yellow |
| `border` | `#E8E4DC` | Structural borders |
| `danger` | `#E34234` | Error / Alert |
| `success` | `#16A34A` | Success |

**Typography**: Geist (sans) + Geist Mono. **NO serif fonts.** Bengali: Noto Sans Bengali.
**Deprecated (banned)**: `#F5C518`, `#1A1A1A`, `#E8B84B`, `#D4941A`, `#0F172A`, `#F8FAFC`, `#15803D`, all Slate/Teal tokens.

## Audit Steps

1. **Read canonical brand files** — `lucky_store_brand_kit.md`, `lucky_store_storefront_brand_kit.md`, `README.md`
2. **Read all token CSS files** — find every `tokens.css`, `globals.css`, `index.css` in each app
3. **Read all tailwind.config.js** — check color mappings and fontFamily declarations
4. **Search for deprecated colors** — grep for banned hex values and `slate-*` / `teal-*` / `gray-*` Tailwind classes
5. **Check typography** — verify Geist is primary; flag any serif fonts as CRITICAL violation
6. **Map findings per app** — green/yellow/red alignment status
7. **Produce priority fix list** — typography violations = P1, color drift = P2, stale artifacts = P3

## Detection Regex (for grep)

```bash
# Deprecated hex values
grep -r "F5C518\|1A1A1A\|E8B84B\|D4941A\|0F172A\|F8FAFC\|15803D" \
  --include="*.css" --include="*.tsx" --include="*.ts" \
  --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=dist

# Slate/Teal Tailwind utilities
grep -r "slate-\|teal-\|cyan-\|sky-\|indigo-\|blue-\|navy-\|azure-\|royal-" \
  --include="*.css" --include="*.tsx" --include="*.ts" \
  --exclude-dir=node_modules --exclude-dir=.next
```

## Common Drift Patterns

- **admin_web**: Two competing token systems (old v1 semantic + new v2 warm). FontFamily.display often has serif fonts (Georgia/Iowan Old Style) — explicitly banned.
- **customer_storefront**: `--color-dim` sometimes set equal to `--color-muted` — loses placeholder text distinction. Missing `--color-accent-dark`.
- **landing page**: Often completely misaligned with old v1 colors.
- **dist_public/**: Stale build artifacts with pre-refactor token names.

## Fix Priority

| Priority | Issue | Example Fix |
|----------|-------|-------------|
| P1 | Serif fonts in tailwind config | Replace with Geist |
| P2 | Color token mismatch | Update tokens.css hex values |
| P2 | Deprecated hex in source | Replace with brand hex |
| P3 | Stale build artifacts | Regenerate after cleanup |
| P3 | Missing `--color-accent-dark` | Add `#C79400` |

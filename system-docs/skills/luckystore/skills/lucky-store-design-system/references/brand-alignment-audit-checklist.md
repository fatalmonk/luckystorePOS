# Lucky Store Brand Alignment Audit Checklist

Reusable workflow for checking if any codebase/app aligns with the canonical brand guidelines.

## Surface-specific brand contract

The live customer storefront and admin/POS UI are related but not interchangeable. Audit them separately. The values below are the **customer storefront** contract verified on 2026-12-18; use the repository's admin token files for `admin_web`.

| Token | Hex | Role |
|-------|-----|------|
| `paper` | `#F6F3EC` | Customer storefront canvas |
| `surface` | `#FFFDF8` | Customer storefront surface |
| `foreground` | `#0B0B0D` | Text Primary |
| `muted` | `#525252` | Customer storefront secondary text |
| `accent` | `#f0c444` | Brand Saffron |
| `accent-muted` | `#FFF8E1` | Soft yellow tints |
| `accent-dark` | `#C79400` | High-contrast text on yellow |
| `border` | `#E1DACD` | Customer storefront structural borders |
| `danger` | `#E34234` | Error / Alert |
| `success` | `#16A34A` | Success |

**Customer storefront typography**: Manrope for body/UI + Bricolage Grotesque for display headings; Bengali: Noto Sans Bengali. Admin/POS typography must be checked from its own current token and font configuration.
**Deprecated (banned)**: `#F5C518`, `#1A1A1A`, `#E8B84B`, `#D4941A`, `#0F172A`, `#F8FAFC`, `#15803D`, all Slate/Teal tokens.

## Audit Steps

1. **Read canonical brand files** — `lucky_store_brand_kit.md`, `lucky_store_storefront_brand_kit.md`, `README.md`
2. **Read all token CSS files** — find every `tokens.css`, `globals.css`, `index.css` in each app
3. **Read all tailwind.config.js** — check color mappings and fontFamily declarations
4. **Search for deprecated colors** — grep for banned hex values and `slate-*` / `teal-*` / `gray-*` Tailwind classes
5. **Check typography per surface** — verify Manrope/Bricolage Grotesque for the customer storefront and the separately documented admin/POS contract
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

- **admin_web**: Two competing token systems (old v1 semantic + new v2 warm). Inspect the target feature before choosing classes.
- **customer_storefront**: Keep the live paper/surface/muted/border values and Manrope/Bricolage Grotesque pairing in sync with production; verify dark tokens separately.
- **landing page**: Often completely misaligned with old v1 colors.
- **dist_public/**: Stale build artifacts with pre-refactor token names.

## Fix Priority

| Priority | Issue | Example Fix |
|----------|-------|-------------|
| P1 | Font contract mismatch | Compare against the target surface's documented font contract |
| P2 | Color token mismatch | Update tokens.css hex values |
| P2 | Deprecated hex in source | Replace with brand hex |
| P3 | Stale build artifacts | Regenerate after cleanup |
| P3 | Missing `--color-accent-dark` | Add `#C79400` |

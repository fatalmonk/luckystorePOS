# Bulk Color Migration Recipe (Customer Storefront)

## Context
`apps/customer_storefront` evolved from a Walmart-style palette (`#FFF34D` accent, `#0071DC` primary, `#5c5200` text on accent) to a pure-yellow-only brand identity. The codebase mixes hardcoded hex values, Tailwind arbitrary-value classes (`bg-[#...]`), and custom `warm-*` tokens. Migrations must touch all three layers simultaneously or the UI looks half-rebranded.

## Detection Script

Run from repo root to audit current drift:

```bash
cd apps/customer_storefront
# Legacy yellows
 grep -roiE '#FFF34D|#FFED29|#ffe721' app --include='*.tsx' --include='*.css' --include='*.ts' | grep -v '\.next'
# Blues (old primary + tailwind utilities)
 grep -roiE '#0b4fd9|#0943b8|#6b9af0|#e8f0fe|#4a8eff|#0071DC|#005bb5' app --include='*.tsx' --include='*.css' --include='*.ts' | grep -v '\.next'
# Blue Tailwind utilities
 grep -roiE 'blue-[0-9]+|text-blue|bg-blue|border-blue|ring-blue|fill-blue|stroke-blue|from-blue|to-blue|via-blue|hover:bg-blue|hover:text-blue|hover:border-blue' app --include='*.tsx' --include='*.css' --include='*.ts' | grep -v '\.next'
# warm-primary class leakage
 grep -roiE 'warm-primary' app --include='*.tsx' --include='*.css' --include='*.ts' | grep -v '\.next'
```

Expected clean result: `0` hits in every category after migration.

## Mapping Table (Design System v2 Yellows)

| Old Hex | New Hex | Shade |
|---|---|---|
| `#FFF34D` / `#FFED29` / `#ffe721` | `#ffe302` | Deep yellow (buttons, accents) |
| `#FBEF51` | `#ffec50` | Mid yellow (hover states) |
| `#E2DA6A` | `#fff287` | Light yellow (secondary highlights) |
| `#C4C087` / `#5c5200` | `#fff8c0` | Pale yellow (borders, subtle backgrounds) |
| `#0b4fd9` / `#0943b8` / `#0071DC` / `#005bb5` / `#6b9af0` / `#e8f0fe` / `#4a8eff` | `#ffe302` | All blue becomes deep yellow |
| `warm-primary` tailwind class | `warm-accent` | Token rename to match tailwind config |

## Safe Execution

1. **Update `tokens.css` root vars first** so `warm-*` Tailwind tokens resolve to new hex values.
2. **Bulk-replace hardcoded hex** across `.tsx`, `.ts`, `.css` using `re.sub` (Python) or `sed` (CLI).
3. **Sweep blue Tailwind utilities** — replace `bg-blue-700` → `bg-[#ffec50]`, remove `text-blue-*`, `border-blue-*`, etc.
4. **Replace `warm-primary` → `warm-accent`** in any component still using the old token name.
5. **Verify**: run Detection Script. Expect zero hits.
6. **Build**: `npm run build` must pass cleanly before commit.

## Verification

```bash
cd apps/customer_storefront
npm run build
```

If `Cannot find name 'getSingleParam'` (or similar) appears, the file lost its import during bulk replace — add missing import manually.

## Pitfalls

- **`.next/` build artifacts** — grep must exclude `.next/` or it reports stale compiled CSS.
- **Arbitrary value syntax** — `bg-[#ffe302]` is valid but `bg-#ffe302` is not. Check brackets.
- **Gradient syntax** — `from-[#ffe302] to-[#fff287]` uses bracket notation; plain `from-blue-50` is invalid after migration.
- **`warm-primary` is NOT in tailwind.config.js** — if code references it, Tailwind falls back to default (transparent/black). Always migrate to `warm-accent`.

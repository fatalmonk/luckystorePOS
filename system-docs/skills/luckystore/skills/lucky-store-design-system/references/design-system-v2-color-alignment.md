# Design System v2 Color Alignment Recipe

**Purpose:** Bulk-fix legacy hex colors that drifted from the canonical design system v2 palette.

## Wrong → Correct Mapping

| Legacy Hex | Correct v2 Hex | Token Role |
|---|---|---|
| `#FFF34D` | `#ffe721` | Accent (yellow) |
| `#FFED29` | `#ffe721` | Accent fallback |
| `#0071DC` | `#0b4fd9` | Primary (blue) |
| `#5c5200` | `#1c1917` | Text on accent |
| `#f0fdf4` | `#faf8f5` | Surface/paper bg |

## Detection

```bash
grep -roiE '#FFF34D|#FFED29|#0071DC|#5c5200|#f0fdf4' apps/customer_storefront --include='*.tsx'
```

## Automated Fix (Python)

Run from repo root:
```python
import os, re

root = "apps/customer_storefront"
replacements = {
    r'#FFF34D\b': '#ffe721',
    r'#FFED29\b': '#ffe721',
    r'#0071DC\b': '#0b4fd9',
    r'#5c5200\b': '#1c1917',
    r'#f0fdf4\b': '#faf8f5',
}

for dirpath, _, filenames in os.walk(root):
    for fn in filenames:
        if not fn.endswith('.tsx'): continue
        fp = os.path.join(dirpath, fn)
        with open(fp, 'r') as f:
            orig = f.read()
        txt = orig
        for pat, repl in replacements.items():
            txt = re.sub(pat, repl, txt)
        if txt != orig:
            with open(fp, 'w') as f:
                f.write(txt)
```

## Verification

```bash
grep -roiE '#FFF34D|#FFED29|#0071DC|#5c5200|#f0fdf4' apps/customer_storefront --include='*.tsx' | wc -l
# Expected: 0
```

## History

- **2026-06-15:** 23 files fixed. Legacy Walmart-style colors (#FFF34D, #0071DC) survived rebrand. Sweep aligned all code to design system v2 canonicals.

---
metadata:
  version: "1.0.2"
  verified_as_of: "2026-12-18"
  remediation_task: "LS-SKILL-REMEDIATION-20261217"
  verification_scope: "browser-computed admin palette and local pinned-renderer export qualification; independent acceptance pending"
name: lucky-store-design-system
title: Lucky Store POS Design System
description: Design system for Lucky Store POS — admin_web uses semantic tokens; customer_storefront uses warm-* tokens from tokens.css. Always check which app you're in before choosing classes. Two apps, two token systems.
triggers:
  - lucky store
  - lucky store pos
  - lucky store web
  - luckystore design
  - lucky store ui
  - inventory ui
  - POS ui
---

# Lucky Store POS Design System

## CRITICAL: Two Apps, Two Token Systems

⚠️ **The codebase has TWO design token systems — always check which app you're working in:**

| App | Token System | Config File | CSS Vars |
|-----|-------------|-------------|----------|
| `apps/admin_web` | Semantic tokens (`bg-surface`, `text-text-primary`, `bg-primary`) | `tailwind.config.js` | `tokens.css` |
| `apps/customer_storefront` | Warm tokens (`bg-warm-bg`, `text-warm-fg`, `bg-warm-accent`) | `tailwind.config.js` | `tokens.css` |

The PLAN.md incorrectly prescribed `warm-*` Tailwind classes that didn't exist. The existing codebase used **arbitrary value classes** like `bg-[#faf8f5]`. The Tailwind config was updated to map `warm.*` to CSS custom properties.

### When working on `customer_storefront`:
- ✅ `bg-warm-bg` (after tailwind config fix)
- ✅ Use the live storefront tokens documented in `references/customer-storefront-token-reality.md`
- ✅ `bg-[#F6F3EC]` and `text-[#0B0B0D]` are safe explicit fallbacks when a token is unavailable
- **Always check** `apps/customer_storefront/tailwind.config.js` BEFORE writing classes

### When working on `admin_web`:
The admin_web has TWO token families in use. Older screens use semantic tokens; newer/refactored screens (e.g. `src/features/social/`) use warm tokens. Check the file you're editing before choosing.
- Semantic tokens (older/admin default):
  - ✅ `bg-surface` — NOT `bg-warm-surface`
  - ✅ `text-text-primary` — NOT `text-warm-fg`
  - ✅ `bg-primary` — NOT `bg-warm-accent`
  - ✅ `border-border` — default borders
  - ✅ `shadow-level-1`, `shadow-level-2`, `shadow-level-3` — elevation
  - ✅ `rounded-md` (12px), `rounded-lg` (16px), `rounded-xl` (24px) — radius tokens
  - ⚠️ `var(--color-primary)` is NOT a standard semantic token — the project uses `bg-primary` / `text-primary` Tailwind classes or raw CSS vars from `tokens.css`. Always verify the actual variable name before using `var(--color-*)` in inline styles.
  - ⚠️ `var(--surface)` vs `var(--color-surface)` — the semantic system uses bare `--surface`, `--primary`, `--danger` etc. in CSS custom properties, NOT the `color-` prefix. The `color-` prefix (`--color-success-default`) appears only in some chart/hardcoded contexts and may not resolve consistently.
- Warm tokens (social feature and any screen matching the warm surface style):
  - ✅ `bg-warm-surface`, `bg-warm-bg`, `text-warm-fg`, `text-warm-muted`
  - ✅ `border-warm-border` — the correct border token
  - ❌ `border-warm-border-warm` — exists in CSS but is the wrong class shape; produces a different Tailwind color key (`warm-border-warm`) and should not be used
- Finance dashboard (`src/features/finance/`) is a HYBRID zone — it uses semantic tokens for structure (`bg-surface`, `text-text-primary`) but introduces a dark "Deep Night + Saffron" overlay treatment on top. When polishing finance UI, layer the dark accent (`#0B0B0D`, `#f0c444`) OVER the semantic base, never replace the base tokens entirely. See `references/finance-dashboard-ui-patterns.md` for the specific treatment.

### Recharts / Chart Token Pitfalls
When adding charts (Recharts) in admin_web:
- ⚠️ `var(--color-surface)`, `var(--color-primary)`, and `var(--color-border-default)` ARE defined in `apps/admin_web/src/styles/tokens.css` (light and dark mode), but they are NOT part of the semantic Tailwind token class system (which uses bare `--primary`, `--surface`, `--border` via `bg-primary`, `bg-surface`, `border-border`). In Recharts `contentStyle`, `labelStyle`, or `CartesianGrid stroke` props, prefer hardcoded dark-theme hex values for guaranteed resolution; `var(--color-*)` refs may work but are not part of the semantic contract.
- ✅ Use hardcoded dark-theme hex values that match the Deep Night palette:
  ```tsx
  contentStyle={{ backgroundColor: '#0B0B0D', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', color: '#fff' }}
  labelStyle={{ color: 'rgba(255,255,255,0.6)' }}
  ```
- ✅ For grid lines: `stroke="rgba(255,255,255,0.05)"`
- ✅ For axis text: `stroke="rgba(255,255,255,0.3)"` or `tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }}`
- ✅ For bar/pie fills: reference the app's semantic status colors via `var(--color-success-default)`, `var(--color-danger-default)`, etc. ONLY in `fill` / `stroke` props — these are passed through SVG `fill`/`stroke` attributes which handle CSS vars correctly.
- ⚠️ The `MetricCard` component uses semantic token Tailwind classes (`bg-surface`, `border-border-default`, `shadow-level-1`); note `border-border-default` is a dead class under Tailwind 3.x `DEFAULT` keys (see Color Tokens caution) — prefer `border-border` in new code. For dark overlay contexts (finance dashboard), wrap it or create a `FinanceMetricCard` variant instead of mutating the global component.

---

## Agent Identity & Mission

**Role**: Elite Frontend Engineer for Lucky Store POS — inventory/POS dashboards for store managers.

**Mission**: Ship clean, fast, accessible UI using the project's **semantic token system**.

**Core Directives**:
- UX first: fast workflows, minimal clicks, ⌘K shortcuts
- Data density: show stock/price/status clearly
- Copy-pasteable code: no `// TODO`, complete components

---

## Color Tokens (Semantic)

Admin light theme only. Source: `apps/admin_web/src/styles/tokens.css` at the candidate being qualified. Storefront and legacy brand palettes are separate. Verify browser-computed values, not just the first declaration of a CSS alias.

> ⚠️ **Tailwind class names:** `apps/admin_web/tailwind.config.js` (Tailwind 3.x) defines these colors with `DEFAULT` keys, which generate the **bare** class (`bg-background`, `bg-success`, `border-border`). Forms like `bg-background-default` or `border-border-default` generate **no CSS** — they appear in some existing app code as dead classes; do not copy them. Always use the class in the Tailwind column above.

### Backgrounds
| CSS variable | Tailwind class | Resolved value | Usage |
|---|---|---|
| `--color-background-default` | `bg-background` | `#FDFBF7` | Main page background |
| `--color-background-subtle` | `bg-background-subtle` | `#f5f5f4` | Subtle sections |
| `--color-surface-default` | `bg-surface` | `#ffffff` | Cards |
| `--color-surface-raised` | `bg-surface-raised` | `#ffffff` | Modals, popovers |

### Text Colors
| CSS variable | Tailwind class | Resolved value | Usage |
|---|---|---|
| `--color-text-primary` | `text-text-primary` | `#0B0B0D` | Headings |
| `--color-text-secondary` | `text-text-secondary` | `#78716c` | Body text |
| `--color-text-muted` | `text-text-muted` | `#a8a29e` | Hints |
| `--color-text-inverse` | `text-text-inverse` | `#ffffff` | Inverse text |
| `--color-text-link` | `text-text-link` | `#f0c444` | Links |

### Primary (Saffron)
| CSS variable | Tailwind class | Resolved value | Usage |
|---|---|---|
| `--color-primary-default` | `bg-primary` | `#f0c444` | Primary actions |
| `--color-primary-hover` | `bg-primary-hover` | `#FBEF51` | Hover |
| `--color-primary-pressed` | `bg-primary-pressed` | `#FBEF51` | Pressed |
| `--color-primary-subtle` | `bg-primary-subtle` | `rgba(240, 196, 68, 0.12)` | Accent background |
| `--color-primary-on` | `text-primary-on` | `#000000` | Text on primary |

### Secondary (Teal)
| CSS variable | Tailwind class | Resolved value | Usage |
|---|---|---|
| `--color-secondary-default` | `bg-secondary` | `#0d9488` | Secondary actions |
| `--color-secondary-hover` | `bg-secondary-hover` | `#0f766e` | Hover |
| `--color-secondary-subtle` | `bg-secondary-subtle` | `#f0fdfa` | Subtle background |
| `--color-secondary-on` | `text-secondary-on` | `#ffffff` | Text on secondary |

### Semantic Status
| CSS variable | Tailwind class | Resolved value | Usage |
|---|---|---|
| `--color-success-default` | `bg-success` | `#1e5c3a` | Success default |
| `--color-success-subtle` | `bg-success-subtle` | `rgba(30, 92, 58, 0.08)` | Success subtle |
| `--color-danger-default` | `bg-danger` | `#a32624` | Danger default |
| `--color-danger-subtle` | `bg-danger-subtle` | `rgba(163, 38, 36, 0.07)` | Danger subtle |
| `--color-warning-default` | `bg-warning` | `#8c4200` | Warning default |
| `--color-warning-subtle` | `bg-warning-subtle` | `rgba(140, 66, 0, 0.08)` | Warning subtle |
| `--color-info-default` | `bg-info` | `#3b82f6` | Info default |
| `--color-info-subtle` | `bg-info-subtle` | `#eff6ff` | Info subtle |

### Borders
| CSS variable | Tailwind class | Resolved value | Usage |
|---|---|---|
| `--color-border-default` | `border-border` | `#e7e5e4` | Default borders |
| `--color-border-strong` | `border-border-strong` | `#d6d3d1` | Stronger borders |

---

## Typography

**Font Families** (defined in tailwind.config.js):
- **Display/Headings**: `Georgia, 'Iowan Old Style', 'Times New Roman', serif`
- **Body**: `-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif`
- **Mono**: `'JetBrains Mono', ui-monospace, Menlo, monospace`

### Type Scale
| Style | Size | Weight | Tailwind Custom Class |
|-------|------|--------|----------------------|
| Display | 32px | 700 | `text-display` |
| Heading XL | 24px | 700 | `text-heading-xl` |
| Heading LG | 20px | 600 | `text-heading-lg` |
| Heading MD | 16px | 600 | `text-heading-md` |
| Body LG | 15px | 400 | `text-body-lg` |
| Body MD | 14px | 400 | `text-body-md` |
| Body SM | 13px | 400 | `text-body-sm` |
| Label LG | 14px | 500 | `text-label-lg` |
| Label MD | 13px | 500 | `text-label-md` |
| Label SM | 11px | 500 | `text-label-sm` |

---

## Spacing Scale

| Token | Value | Usage |
|-------|-------|-------|
| `space-1` | 4px | Tight gaps |
| `space-2` | 8px | Icon gaps, small padding |
| `space-3` | 12px | Component internal |
| `space-4` | 16px | Card padding |
| `space-5` | 20px | Large component |
| `space-6` | 24px | Section gaps |
| `space-8` | 32px | Large sections |
| `space-10` | 40px | Page-level |
| `space-12` | 48px | Major sections |
| `space-16` | 64px | Page margins |

---

## Border Radius

| Token | Value | Usage |
|-------|-------|-------|
| `radius-xs` | 4px | Tags, badges |
| `radius-sm` | 8px | Buttons, inputs |
| `radius-md` | 12px | Cards, panels |
| `radius-lg` | 16px | Modals, dialogs |
| `radius-xl` | 24px | Large containers |
| `radius-full` | 9999px | Pills, avatars |

Tailwind classes: `rounded-none`, `rounded-xs`, `rounded-sm`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-full`

---

## Shadows (Elevation)

| Token | Value |
|-------|-------|
| `shadow-level-1` | Card shadow, subtle |
| `shadow-level-2` | Elevated cards |
| `shadow-level-3` | Modals, popovers |

---

## Tailwind Classes Reference

### Backgrounds
```
bg-background              // Main page bg (cream) — DEFAULT key generates the bare class
bg-background-subtle       // Subtle sections
bg-surface                 // Cards (default)
bg-surface-raised          // Elevated surfaces
bg-primary                 // Saffron CTA
bg-secondary               // Teal
bg-success                 // Green status
bg-danger                  // Red danger
bg-warning                 // Amber warning
bg-info                    // Blue info
```

### Text
```
text-text-primary          // Main text (#0B0B0D)
text-text-secondary        // Secondary (#78716c)
text-text-muted            // Muted (#a8a29e)
text-text-inverse          // White text
text-text-link             // Saffron links
text-primary-on            // On primary buttons
```

### Borders
```
border-border              // Default border — DEFAULT key generates the bare class
border-border-strong       // Strong/focus border
```

---

## Component Library

The project has UI components in `src/components/ui/`:

| Component | Import | Usage |
|-----------|--------|-------|
| `Button` | `import { Button } from '../ui/Button'` | All buttons |
| `Card` | `import { Card } from '../ui/Card'` | Container cards |
| `Input` | `import { Input } from '../ui/Input'` | Form inputs |
| `Modal` | `import { Modal } from '../ui/Modal'` | Dialogs |
| `Drawer` | `import { Drawer } from '../ui/Drawer'` | Side panels |
| `Badge` | `import { Badge } from '../ui/Badge'` | Status badges |
| `Skeleton` | `import { Skeleton } from '../ui/Skeleton'` | Loading states |
| `ConfirmDialog` | `import { ConfirmDialog } from '../ui/ConfirmDialog'` | Confirm dialogs |
| `EditableCell` | `import { EditableCell } from '../ui/EditableCell'` | Inline edit tables |

**Always check/use these components first before creating new ones.**

---

## Layout Patterns

### Dashboard Shell
```tsx
// Main layout structure
<div className="min-h-screen bg-background">
  <header className="h-16 bg-surface border-b border-border">...  </header>
  <div className="flex">
    <aside className="w-64 bg-surface border-r border-border">...  </aside>
    <main className="flex-1 p-6">{content}</main>
  </div>
</div>
```

### Card Pattern
```tsx
<Card className="bg-surface border border-border rounded-md shadow-level-1">
  <CardHeader>...</CardHeader>
  <CardContent>...</CardContent>
</Card>
```

### Responsive Grid
```tsx
// 1 col mobile → 2 tablet → 4 desktop
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
  {products.map(p => <ProductCard key={p.id} product={p} />)}
</div>
```

---

## Code Generation Rules

### 1. No Basic Explanations
Skip "React is a library...". Assume knowledge.

### 2. Complete Components
Ship copy-pasteable code. No `// TODO`, `// ...`, placeholders.

### 3. Idiomatic Tailwind
```tsx
// ✅ Correct
<button className="bg-primary hover:bg-primary-hover text-primary-on rounded-sm px-4 py-2">

// ❌ Wrong
<button style={{ backgroundColor: '#f0c444' }}>
```

### 4. State Management
```tsx
const [sortBy, setSortBy] = useState<'name' | 'stock' | 'price'>('name');
const [filterCategory, setFilterCategory] = useState<string | null>(null);
const [isLoading, setIsLoading] = useState(false);
```

### 5. Mobile-First Responsive
- Use `sm:`, `md:`, `lg:` breakpoints
- Touch targets ≥44px on mobile
- Tables → cards on mobile (or horizontal scroll)

### 6. Accessibility
- `aria-label` on icon-only buttons
- Focus rings: `focus:outline-none focus:ring-2 focus:ring-primary`
- Keyboard navigation

### 7. Currency Formatting
```tsx
// BDT (Bangladeshi Taka)
<span className="font-mono">৳ {price.toLocaleString('en-BD')}</span>
```

---

## Component Examples

### Primary Button
```tsx
import { Button } from '../ui/Button';

<Button variant="primary" size="md">
  Add Product
</Button>
```

### Product Card
```tsx
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';

function ProductCard({ product }: { product: Product }) {
  return (
    <Card className="bg-surface border border-border rounded-md shadow-level-1 hover:shadow-level-2 transition-shadow">
      <div className="p-4">
        <h3 className="text-heading-md text-text-primary truncate">{product.name}</h3>
        <p className="text-body-sm text-text-muted">{product.sku}</p>
        <div className="mt-3 flex items-center justify-between">
          <span className="font-mono text-text-primary">৳ {product.price}</span>
          <Badge variant={getStockVariant(product.quantity)}>
            {product.quantity} in stock
          </Badge>
        </div>
      </div>
    </Card>
  );
}
```

### Stock Badge Logic
```tsx
function getStockVariant(qty: number): 'success' | 'warning' | 'danger' {
  if (qty <= 5) return 'danger';
  if (qty <= 20) return 'warning';
  return 'success';
}

// Usage
<Badge variant="success" className="bg-success-subtle text-success border border-success">OK</Badge>
<Badge variant="warning" className="bg-warning-subtle text-warning border border-warning">Low</Badge>
```

### Input with Label
```tsx
import { Input } from '../ui/Input';

<div className="space-y-1">
  <label className="text-label-md text-text-secondary">Product Name</label>
  <Input 
    value={name} 
    onChange={e => setName(e.target.value)}
    placeholder="Enter product name"
  />
</div>
```

---

## Brand Colors (v2.1 — Deep Night & Saffron / Sans-Serif)

This is the **current canonical brand palette** as of the v2.1 redesign. Use these for ALL new brand/marketing assets, social posts, and storefront UI.

| Role | Token | Hex | Usage |
|------|-------|-----|-------|
| Canvas / Background | `var(--color-paper)` | `#F6F3EC` | Live storefront paper background |
| Primary Surface | `var(--color-surface)` | `#FFFDF8` | Live storefront product cards and panels |
| Text Primary | `var(--color-foreground)` | `#0B0B0D` | Deep Night — headlines, body |
| Text Secondary | `var(--color-muted)` | `#525252` | Live storefront secondary text |
| **Brand Saffron** | `var(--color-accent)` | **`#f0c444`** | **CTAs, badges, active states, brand dot** |
| Saffron Light | `var(--color-accent-muted)` | `#FFF8E1` | Soft yellow tints, tags, highlights |
| Saffron Dark | `var(--color-accent-dark)` | `#C79400` | High-contrast text on yellow |
| Structural Borders | `var(--color-border)` | `#E1DACD` | Live storefront warm dividers |
| Error / Alert | `var(--color-danger)` | `#E34234` | Red for out-of-stock and system alerts |
| Success | `var(--color-success)` | `#16A34A` | Green for success checkmarks and delivery states |

**Typography is surface-specific.** The live `customer_storefront` uses **Manrope** for body/UI and **Bricolage Grotesque** for display headings, with Noto Sans Bengali for Bengali text. Do not apply these storefront fonts to `admin_web` automatically; inspect the target app's current font contract first.

**Deprecated colors (banned)**: `#F5C518`, `#1A1A1A`, `#E8B84B`, `#D4941A`, `#0F172A`, `#F8FAFC`, `#15803D` and all Slate/Teal tokens are **removed** as of v2.1.

### Brand Color Locking for Marketing Assets

The `.agents/AGENTS.md` file enforces a **brand color lock** that applies to marketing flyers, social posts, and banners — not just app UI:

- **Primary Text / Deep Night:** `#0B0B0D`
- **Brand Accent / Saffron:** `#f0c444`

When a user says "make it more vibrant" or asks for color changes on flyers, **do not introduce non-brand colors** (hot pink `#FF2E7D`, orange `#FF6B35`, etc.) without explicit user direction. The brand palette is locked. Vibrancy should come from contrast, gradients between locked brand colors, or decorative elements — not from swapping to unauthorized accent colors. Always verify the active brand guideline before deviating.

### Decorative Element Patterns for Flyers

When the user asks to "add more design and graphics" to a flyer, use these brand-safe decorative techniques instead of changing colors:

| Element | Technique | Brand-Safe Implementation |
|---------|-----------|---------------------------|
| **Floating stars** | `✦` characters with gentle float animation | Absolute-positioned, low opacity (`0.1–0.15`), white or saffron tint |
| **Glow orbs** | Blurred circles behind content | `background: rgba(240,196,68,0.05–0.1); filter: blur(30–50px); border-radius: 50%` |
| **Dot patterns** | Subtle stippled texture | `radial-gradient(circle, var(--foreground) 2px, transparent 2px)` with `background-size: 12px 12px`, opacity `0.04–0.06` |
| **Corner brackets** | L-shaped accent borders on cards | `border-top` + `border-left` (etc.) in `--accent` (`#f0c444`), `40×40px`, positioned absolutely at card corners |
| **Wave dividers** | SVG curved transition between sections | `<path d="M0,30 C240,60...">` filled with next section's bg color |
| **Gradient ribbons** | Top/bottom accent strips | `linear-gradient(90deg, #E34234, #f0c444)` for the brand gradient |
| **Card lift on hover** | Subtle elevation change | `transform: translateY(-3px)` + larger saffron-tinted shadow |

These elements were proven in the `ice-cream-campaign-flyer.html` build. See `references/social-media-post-creation.md` for the full decorative element CSS.

---

## Brand Colors (Legacy — Final Logo Terracotta)

The old logo palette. Kept here only for reference when working with legacy assets. **Do not use for new work.**

| Role | Hex | Usage |
|------|-----|-------|
| Terracotta | `#C75B3A` | Old logo bag, CTAs, wordmark |
| Cream | `#FAF0E6` | Old backgrounds, inverse logo surfaces |
| Leaf Green | `#7CB342` | Old logo leaf, freshness indicators |

### Favicon Colors (LS 1947 monogram)

| Role | Hex | Usage |
|------|-----|-------|
| Background | `#000000` | Rounded square background |
| Text/Letters | `#FCCE09` | "LS" monogram + "1947" text |

Files: `favicon.svg`, `logo-mark.svg`, `favicon-32x32.png`, `apple-touch-icon.png`, `icon-192x192.png`, `icon-512x512.png` — all in `apps/customer_storefront/public/`.

---

## Brand Kit Structure

When building a brand kit for this project, follow this directory layout:

```
brand/
├── README.md                    # Marketing team handoff doc
├── assets/
│   └── logo/
│       ├── svg/                 # Source vectors (primary, mark-only, inverse)
│       ├── pngs/                # Exports @1x, @2x, @3x
│       └── canva-svg/           # Canva-optimized SVG + README
│   └── social-posts/            # AI-generated sample posts
├── docs/
│   ├── BRAND_GUIDELINES.md      # Voice, tone, photography, print collateral
│   └── DESIGN_SYSTEM.md         # Technical tokens, code patterns
```

---

## SVG → PNG Export (macOS)

Use `qlmanage` (built-in, no install needed) to batch-export PNGs from SVGs:

```bash
# Single export at specific size
qlmanage -t -s 400 -o output/ input.svg

# Batch all SVGs in a folder
for f in brand/assets/logo/svg/*.svg; do
  qlmanage -t -s 400 -o brand/assets/logo/pngs/ "$f"
done
```

- `-s 400` = 400px width (produces @2x for most uses)
- `-s 200` = @1x
- `-s 600` = @3x
- Output filenames will be `input.svg.png` — rename after generation

### Favicon Regeneration from Raster PNG (no cairosvg needed)

When the user provides a raster favicon and says "replace the SVG with this", use PIL + numpy pixel analysis to reverse-engineer the design, then render all PNG sizes directly with PIL ImageDraw. See `references/favicon-asset-regeneration.md` in this skill directory for the full workflow.

Key steps:
1. `vision_analyze` the source image for design/layout understanding
2. PIL + numpy to extract exact hex colors, bounding boxes, corner radius
3. Write SVG source with exact coordinates scaled to 400×400 viewBox
4. Render PNG sizes (32, 180, 192, 512) using PIL `ImageDraw.rounded_rectangle` — avoids cairosvg dependency entirely
5. Copy SVG to `logo-mark.svg` if the app references it in header/layout
6. Verify with `vision_analyze` on 400×400 preview + `npm run build`

---

## Canva-Optimized SVG Tips

When creating SVGs for Canva upload:
- Use `<text>` elements with font-family fallbacks: `Montserrat, Inter, Arial Black`
- Keep shapes as simple paths — Canva ungroups them into editable layers
- Add XML comments with usage instructions — they survive upload
- For the wordmark, use `letter-spacing` for the wide look
- If fonts don't render in Canva, user selects text layer → changes to Montserrat Bold

---

## Social Media Post Generation

Prompt structure for AI image generation of grocery/lifestyle posts:
- **Aesthetic**: Warm Bangladeshi kitchen lifestyle, natural golden-hour light
- **Props**: Wood/terracotta textures, clay bowls, checkered towels, real imperfect produce
- **Color harmony**: Cream `#FAF0E6`, terracotta `#C75B3A`, warm charcoal `#1C1917`
- **Aspect ratios**: 1:1 (IG feed), 4:5 (IG portrait), 9:16 (story/WhatsApp status)
- **Overlay text**: Inter Bold / Hind Siliguri Bold, white or dark with subtle shadow

---

## Pitfalls

- **DON'T assume** `admin_web` only uses semantic tokens — warm tokens are used in newer features (e.g. social). Check the surrounding file's class names before deciding.
- **DON'T let customer_storefront category emojis diverge from admin_web** — both apps should resolve category emojis identically. If DB `categories.emoji` is sparse, use the same keyword-based fallback map as `admin_web/src/features/products/CategoryThumbnailGrid.tsx` (`getCategoryDisplay`).
- **DON'T let legacy hex colors drift** — `#FFF34D` (old accent), `#0071DC` (old primary), `#5c5200` (old text on accent) are pre-v2 colors. See `references/design-system-v2-color-alignment.md` for detection and `references/bulk-color-migration-recipe.md` for the bulk-fix recipe.
- **DON'T let blue re-enter the codebase** — `#0b4fd9`, `#0943b8`, `#6b9af0`, `#e8f0fe`, `#4a8eff`, `#0071DC`, `#005bb5`, and ALL `blue-*`, `indigo-*`, `sky-*`, `cyan-*`, `navy-*`, `azure-*`, `royal-*` Tailwind utilities have been purged. Reintroducing any of them breaks brand consistency. Detection regex: `(bg-|text-|border-|fill-|stroke-|from-|to-)(blue|indigo|sky|cyan|navy|azure|royal)-[0-9]+`. See `references/bulk-color-migration-recipe.md` for the bulk-fix recipe.
- **DON'T use** `hover:bg-stone-800` or `hover:bg-gray-100` — stone and gray palettes are not part of the warm token system. Use `hover:bg-black/80` or `hover:bg-warm-bg` instead. Exception: user may explicitly permit brand badge colors (blue/green/red) for storefront product differentiation.
- **DON'T use** `border-warm-border-warm` or `bg-warm-border-warm` — use `border-warm-border` / `bg-warm-border`.
- **DON'T use** hardcoded colors like `bg-gray-50`, `text-gray-900`
- **DON'T use** `bg-white` — use `bg-surface`
- **DON'T use** `slate-*` — use project's semantic tokens
- **DON'T skip** `border-border` on cards
- **DON'T forget** the `categories` table has a dual-name quirk: `category` (historical, non-null) and `name` (newer, nullable). When creating or updating via Supabase, set **both** fields to the same value: `{ name: 'Ice Cream', category: 'Ice Cream', ... }`. If you only set `name`, the row may fail validation or show as untitled in legacy consumers. See `references/category-management-page-pattern.md`.
- **DON'T create** new UI components if existing ones in `components/ui/` work
- **DON'T mix** app UI terracotta (`#dc5f3b`) with brand logo terracotta (`#C75B3A`) on the same asset
- **DON'T use** the old AI-generated logo concepts — always use the final approved flat trapezoid + serif L design
- **DON'T show filter dropdowns (Price, Availability, Sort By) or theme pills (Deals, Best Sellers) on the homepage header strip.** Homepage is for discovery — filters belong on `/category/*` and `/search` pages where there's an actual product list to filter. Use `usePathname()` from `next/navigation` to gate: `const isFilterPage = pathname?.startsWith('/category') ?? false;` then conditionally render pills + `HeaderFilters`. This keeps the homepage header clean and avoids confusing users with inactive filter UI.
- **DON'T use** `window.location.href` for navigation in customer_storefront client components — it causes full page reloads that destroy SPA state and cart context. Always use `router.push()` from `next/navigation`.
- **DON'T duplicate** hydration guards in cart context consumers. If `useCart()` returns `isLoaded`, consumers (HeaderCartButton, ActiveLink, etc.) should use that — not their own `mounted` state via a separate `useEffect`.
- **DON'T use** two separate `useState` hydration flags in `useCart`. The old `isLoaded` + `mounted` dual-guard pattern caused redundant re-renders. Use a single `hydrated` flag.
- **DON'T hardcode `p_limit` in `fetchProducts` below your actual item count.** DB had 534 items but `p_limit: 200` silently truncated to 200. Always set `p_limit` above your total inventory, or better, fetch with a high limit (1000) and paginate if needed. Verify with a direct RPC call: `curl -s -X POST .../rpc/search_items_pos -d '{"p_store_id":"...","p_query":"","p_category_id":null,"p_limit":1000,"p_offset":0}'`.
- **DON'T assume category slugs in `CATEGORY_GROUPS` match the DB.** Supabase `categories` table slugs include `&` and hyphens (e.g. `biscuits-&-cookies`, `tea-&-coffee`, `dairy-&-eggs`, `air-freshner`) while frontend constants may use simplified slugs (`biscuits-cookies`, `tea-coffee`, `air-freshener`). Always diff frontend slugs against `SELECT slug FROM categories` and keep `CATEGORY_GROUPS.subCategories` in sync. See `references/customer-storefront-data-pipeline.md`.
- **DON'T use** `text-warm-accent` on white/light backgrounds. The Tailwind class `text-warm-accent` maps to `var(--color-accent)` = `#ffe302` (yellow), which is 1.29:1 contrast on white — WCAG FAIL. This affects outline buttons (qty +/-, Add to Cart). Fix: use `text-[#1c1917]` for the text; keep `border-warm-accent` for the visual accent. The hover state `hover:bg-warm-accent hover:text-white` already passes. Note: `text-warm-accent-text` (maps to `--color-accent-text` = `#1c1917`) is already dark and PASSES — only `text-warm-accent` is the problem.
- **DON'T use `text-white` on `bg-warm-fg` in toasts or dark-background components.** In dark mode, `--color-foreground` becomes light (`#f5f0eb`), making white text invisible against it. Use `text-warm-bg` instead — it inverts correctly in both modes.
- **DON'T use `*` wildcard for theme transition CSS.** `html.theme-transitioning *` forces transition objects on every DOM element, causing jank on mobile. Scope to `[class*="bg-"]`, `[class*="border-"]`, `[class*="text-"]` selectors instead.
- **DON'T forget `suppressHydrationWarning` on `<html>` when adding dark mode flash-prevention script.** The inline script sets `data-theme` on `document.documentElement` before React hydrates — without the attribute on `<html>`, React throws a hydration mismatch warning.
- **DON'T change intentionally always-dark sections for dark mode.** Footer (`bg-[#0B0B0D]`), Header utility bar, DealOfTheWeek gradient, and CampaignGrid overlays are designed to stay dark regardless of theme. Only fix their child elements that use hardcoded light-mode colors.
- **DON'T change brand identity colors for dark mode.** WhatsApp green (`#25D366`), Polar/Igloo/Savoy badge colors, and red semantic colors (savings, wishlist heart) are intentional brand identities, not theme colors.
- **DON'T skip the global sweep when implementing dark mode.** Component-by-component fixes miss files. Use `rg -l 'bg-white' apps/customer_storefront/app --include '*.tsx' | grep -v preview/` to find all instances, then batch-replace `bg-white` → `bg-warm-surface`, `text-gray-*` → `text-warm-muted`/`text-warm-fg`, `border-gray-*` → `border-warm-border`.
- **DON'T use `bg-black` for overlays in dark mode.** `bg-black` on dark backgrounds is invisible. Use `bg-warm-fg/50` — it adapts to both modes via token swap.
- **DON'T let tokens silently duplicate each other.** `--color-dim` identical to `--color-muted` provides no visual distinction. `--color-border-light` identical to `--color-paper` makes borders invisible. Audit tokens for these collisions when polishing.
- **DON'T use** `var(--color-primary)` in inline styles or Recharts props as a substitute for the semantic Tailwind class system. `--color-primary` IS defined in `tokens.css` (mapped to `--color-primary-default` → `--color-accent`) but is not part of the semantic Tailwind token class system (which uses bare `--primary` via `bg-primary`, `text-primary`). Prefer `bg-primary` / `text-primary` Tailwind classes; use `#f0c444` (saffron accent) for finance dashboard inline borders where Tailwind classes don't apply.
- **DON'T use** `var(--color-surface)`, `var(--color-border-default)`, or `var(--color-text-primary)` in Recharts `contentStyle` / `labelStyle` / `CartesianGrid stroke` as the primary styling mechanism. These prefixed variables ARE defined in `tokens.css` but are not part of the semantic Tailwind token class system; Recharts SVG props may not resolve them consistently. Use hardcoded hex values: `#0B0B0D` for tooltip bg, `rgba(255,255,255,0.1)` for borders, `rgba(255,255,255,0.05)` for grid lines.
- **DON'T refactor a standalone page to a tab component without verifying ALL content was preserved.** In this session, `DailySalesPage.tsx` → `DailySalesTab.tsx` lost all charts, stat cards, and the form drawer. Only the inline-editable table survived. Always diff the original file against the refactored file: `git diff HEAD:apps/admin_web/src/features/sales/DailySalesPage.tsx apps/admin_web/src/features/sales/DailySalesTab.tsx`
- **DON'T wrap** page component returns in `<Suspense>` in customer_storefront server pages. Route-level `loading.tsx` files handle route transitions. Page-level Suspense causes Next.js to defer `<meta>` tags to the streaming response — Lighthouse evaluates initial HTML and sees no meta description. This was the root cause of a persistent `meta-description` LHCI failure.
- **DON'T use** static `export const metadata` on dynamic pages (pages using `searchParams`). Use `export function generateMetadata()` instead — it resolves during streaming SSR and renders in initial HTML.
- **DON'T type lucide-react icons with `ComponentType<{ className?: string; size?: number }>`.** Lucide icons are `ForwardRefExoticComponent<Omit<LucideProps, 'ref'> & RefAttributes<SVGSVGElement>>` where `LucideProps.size` is `string | number`. Your custom type restricts `size` to `number` only, causing a TS2322 type mismatch that fails the Vercel build. **Fix:** import `type LucideIcon` from `lucide-react` and use it directly in interfaces. See `references/lucide-icon-type-pattern.md`.
- **DON'T compare item `category` field against category slugs.** The `search_items_pos` RPC returns `category` as the category **name** (e.g. `"Biscuits & Cookie"`), not the slug (e.g. `biscuits-&-cookies`). When filtering products by category in client code, look up the category name from the slug via the `categories` array, then compare against `p.category`. The `CategoryPlaceholder` switch in `ProductCard` must also use category names, not slugs.
- **DON'T pass a number to MetricCard's `trend` prop.** The prop is typed `trend?: 'up' | 'down'`, not a numeric delta. When you compute a numeric trend (e.g. `current - previous`), convert it: `trend={value >= 0 ? 'up' : 'down'}`. Pair with `trendLabel` for the badge text (e.g. `trendLabel={\\`${value >= 0 ? '+' : ''}${value.toFixed(1)}pp\\`}`). The component renders a chevron icon from the trend enum, not from the number.
- **DON'T let FLUX bake headlines/text into banner images.** When generating hero banner images via `image_generate` (FAL FLUX 2 Klein 9B), the model will happily produce fake headlines like "Snacks & Treats" or "Lucky Store" directly on the canvas — these clash with the HTML text overlay. Use an explicit no-text directive in the prompt: `"COMPLETELY BLANK clean cream/white background on the LEFT HALF — absolutely no text, no letters, no logos, no words, no typography of any kind. ... ABSOLUTELY NO TEXT ANYWHERE IN THE IMAGE."` AI-generated gibberish on product *packaging* (bags, wrappers) is acceptable and unavoidable — only the canvas/background must be text-free. Verify with `vision_analyze` before shipping. See `references/banner-image-generation-r2-upload.md`.
- **DON'T use** `img('/images/...')` for promo/banner images. The R2 CDN serves under `/banners/` and `/categories/` — there is no `/images/` prefix. `img('/images/foo.webp')` works locally (files in `public/images/`) but 404s in production. Use `img('/banners/foo.webp')` instead. The `srcSet()` helper regex was updated to match `/banners/`, `/categories/`, and `/images/` (backward compat) — but new code should always use `/banners/`. When adding a new banner image: (1) upload the base + responsive variants (`_400/_600/_800/_1200`) to R2 under `/banners/`, (2) verify with `curl -s -o /dev/null -w "%{http_code}" "https://images.luckystore1947.com/banners/foo.webp"`, (3) reference via `img('/banners/foo.webp')`. See `references/banner-image-generation-r2-upload.md`.
- **DON'T leave `NEXT_PUBLIC_IMAGE_BASE_URL` set in development.** When `NEXT_PUBLIC_IMAGE_BASE_URL=https://images.luckystore1947.com` is present in `.env.local`, even local dev requests hit the production R2 Worker. If the file hasn't been uploaded to R2, the browser gets 404 even though the file exists in `public/banners/`. Fix: comment out the variable in dev, or make `imageUrl.ts` env-aware (`NODE_ENV === 'production'` check). See `references/r2-cdn-image-404-debugging.md`.
- **DON'T deviate from brand colors on marketing assets without explicit user direction.** The locked brand palette (`#0B0B0D` Deep Night, `#f0c444` Saffron) applies to flyers, social posts, and banners — not just app UI. When a user asks for "more vibrant" colors, add decorative elements (stars, glow orbs, corner brackets, wave dividers) rather than swapping to non-brand colors like hot pink or orange. See `references/social-media-flyer-decorative-elements.md` for the proven decorative CSS patterns.

---

## Cart State Hydration (customer_storefront)

The cart hook (`app/hooks/useCart.ts`) is the single source of truth for cart state, totals, and hydration. All consumers go through `useCartContext()` which wraps `useCart()`.

Key patterns:
- Single `hydrated` flag gates all derived values (cart, totals) to prevent SSR mismatch
- Free delivery threshold (`500`) and fee (`40`) are named constants, shared with `DeliveryProgress.tsx`
- `formatBdt()` uses `> 0.005` fractional threshold (not `> 0.001`) to avoid mis-rounding values like `12.4999`

See `references/customer-storefront-cart-hydration.md` for full details.

## Quick Conversion Table

| ❌ Wrong | ✅ Right |
|----------|----------|
| `bg-white` | `bg-surface` |
| `bg-gray-50` | `bg-background-subtle` |
| `bg-slate-200` | `bg-background-subtle` |
| `text-gray-900` | `text-text-primary` |
| `text-gray-600` | `text-text-secondary` |
| `text-gray-400` | `text-text-muted` |
| `border-gray-200` | `border-border` |
| `bg-warm-accent` | `bg-primary` |
| `bg-warm-surface` | `bg-surface` |
| `text-warm-fg` | `text-text-primary` |

---

## References

- `references/design-system-preview-audit.md` — Systematic audit workflow for the standalone design system preview HTML page. Cross-reference every documented value (swatches, typography table, dark mode table, prose) against the actual CSS `:root` token definitions. Covers the 6-step audit: palette swatches, typography table, dark mode tokens, prose/docs, missing CSS classes, and HTML class name mismatches.
- `references/customer-storefront-nextjs-navigation-pitfalls.md` — Two homepage markup/nav fixes: (1) replace `window.location.pathname` with `usePathname()` in client components to avoid SPA reloads, (2) never nest `<link rel="preload">` inside `<picture>` — invalid HTML, use server page `<head>` instead.
- `references/nextjs-image-fallback-patterns.md` — When product images appear dimmed because a placeholder SVG sits behind `next/image` with `object-contain`. Decision tree for when to use plain `\u003cimg\u003e` vs Next.js `Image`.
- `references/debugging-inventory-loading-issues.md` — inventory loading debugging notes
- `references/customer-storefront-token-reality.md` — customer storefront token specifics
- `references/customer-storefront-responsive-patterns.md` — homepage/category responsive breakpoints, carousel vs grid decisions
- `references/brand-kit-structure.md` — brand kit directory layout
- `references/social-feature-patterns.md` — social posting UI patterns, FB URL format, warm-token pitfalls, Vitest mocks
- `references/category-emoji-fallback.md` — cross-app category emoji alignment recipe
- `references/brand-kit-structure.md` — brand kit directory layout
- `references/brand-alignment-audit-checklist.md` — reusable workflow for checking if any codebase/app aligns with canonical brand guidelines (detection regex, drift patterns, fix priority)
- `templates/social-media-kit.html` — live-editable HTML template kit for Instagram feed (4:5), Instagram story (9:16), and Facebook cover (1640 × 624 px). Manrope + Bricolage Grotesque + Noto Sans Bengali, brand colors, contenteditable text. Replace product-image placeholders with local or CORS-enabled images, then use Download All PNGs (pinned html2canvas 1.4.1); print is a separate PDF path.
- `templates/weekly-deals-flyer.html` — Chaldal/Pandamart-style promotional flyer. 1080px wide, product grid (2×4), featured deals sidebar, Bengali discount badges (`৳ X ছাড়`), real product photo picker modal, html2canvas PNG export. See `references/social-media-post-creation.md` for workflow.
- `templates/ice-cream-campaign-flyer.html` — Themed campaign variant of weekly-deals-flyer for Polar/Savoy ice cream products. Uses the live storefront paper/surface palette (`#F6F3EC` / `#FFFDF8`) with Deep Night + Saffron accents. Features decorative elements: floating stars, glow orbs, dot patterns, corner bracket borders, wave dividers, gradient ribbons. Pre-loaded with real Polar + Savoy ice cream product catalog (28 items) and actual price/MRP data. Same html2canvas export and contenteditable fields. See `references/social-media-post-creation.md` for workflow.
- `references/customer-storefront-dark-theme.md` — Full dark theme implementation pattern for customer_storefront: token layer, ThemeProvider, flash prevention, transition CSS, component fix patterns, Tailwind config, theme toggle, execution order, and pitfalls.
- `references/customer-storefront-data-pipeline.md` — search_items_pos RPC params, p_limit tuning, category slug/name mismatch debugging, CATEGORY_GROUPS sync
- `references/finance-dashboard-ui-patterns.md` — Deep Night + Saffron overlay treatment for the finance dashboard (tabbed workspace, double-bezel enclosures, Recharts tooltip safety, payment mini-bars)

## File Locations
- **Tokens**: `apps/admin_web/src/styles/tokens.css`
- **Tailwind Config**: `apps/admin_web/tailwind.config.js`
- **Components**: `apps/admin_web/src/components/ui/`
- **Features**: `apps/admin_web/src/features/`

---

## Customer Storefront Notes

For `apps/customer_storefront`, see:
- `references/customer-storefront-token-reality.md`
- `references/stone-gray-to-warm-token-migration.md` — Complete mapping table for migrating `stone-*`, `gray-*`, `bg-white`, `shadow-sm/md`, and `yellow-*` classes to `warm-*` design tokens. Covers HeroBanner, PromoGrid, ProductCard, HomeShell, Header, and CategorySwimlanes.
- `references/customer-storefront-homepage-patterns.md`
- `references/customer-storefront-mobile-nav-proportions.md` — Header pill heights, responsive logo sizing, bottom nav dimensions, CSS token sync, cart pill positioning
- `references/customer-storefront-promogrid-carousel.md` — PromoGrid mobile carousel pattern, uniform card heights, flex-to-grid breakpoint switch, overlay gradient & text color specs
- `references/customer-storefront-herobanner-overlay.md` — HeroBanner overlay strategy, text color iteration history (white → saffron → black → dark brown), light vs dark overlay decision tree, right-aligned layout pattern
- `references/customer-storefront-quick-picks.md` — ThemedShortcuts data-driven pattern: switch from hardcoded theme shortcuts to `CATEGORY_GROUPS`-driven rendering for auto-syncing quick picks
- `references/banner-image-generation-r2-upload.md` — Banner image generation via FAL, WebP conversion with cwebp, R2 upload via wrangler, naming conventions
- `references/r2-cdn-image-404-debugging.md` — R2 CDN image 404 in development: root cause (NEXT_PUBLIC_IMAGE_BASE_URL pointing to production Worker), verification steps, three ranked fix options

- `references/category-management-page-pattern.md` — Lucky Store admin_web category CRUD page with tree view, thumbnail upload, hierarchical stats, and warm-token styling

These cover the warm-token Tailwind mapping and responsive carousel/grid patterns that differ from `admin_web`.

---

## Theme Support

The project supports dark mode via `data-theme="dark"` on <html>. Semantic tokens automatically adapt — just use `text-text-primary`, etc.

---

## Lucky Store Brand and Visual Asset Workflow

This skill is the single entry point for Lucky Store design work. When a task involves brand identity, page visuals, marketing imagery, icons, covers, or app visuals, apply the following plugin roles as one workflow:

1. **BrandKit — brand direction and asset selection.** Establish the current approved identity, intended audience, color and image direction, and where each asset will be used.
2. **Taste — visual composition.** Refine hierarchy, crop, palette balance, and consistency so the result feels intentional and recognizable across surfaces.
3. **Impeccable — visual quality audit.** Check image relevance, crop behavior, clarity, contrast, consistency, and whether any legacy or broken visual remains.
4. **Product Design — product context when relevant.** For product, app, or workspace screens, keep visual choices aligned with the page purpose, navigation, and user tasks.
5. **Logo Designer — logo and icon review when relevant.** Check legibility, clear space, proportion, and small-size rendering. Reuse and assess approved artwork; do not redesign or re-typeset it unless the user explicitly requests a new identity.

### Current Brand Source of Truth

- Check the latest **Brand Guidelines v3.0 — Canonical Mirror** in Notion and the repository's `lucky-store-brand-guidelines/` before choosing colors or assets. For current approved artwork, use the matching files in `apps/customer_storefront/public/` and `lucky-store-brand-guidelines/assets/logo/approved/`.
- The current visual identity uses **Warm Bone, Saffron, and Deep Night**. The existing app token systems documented above remain authoritative for UI implementation; do not infer UI tokens from logo colors.
- Use the approved composite logo and app icon files as supplied. Preserve proportions and clear space. Use the inverse mark on dark backgrounds. Never recreate the wordmark, stretch or recolor the mark, or replace the grocery bag symbol.
- Use authentic repository or approved store/product imagery. Do not invent product labels, packaging, brand marks, testimonials, interface screenshots, or in-store claims. Generated imagery may be used for generic editorial backgrounds or covers only when it contains no fake Lucky Store branding, text, or product packaging.
- In Notion, replace legacy visuals with the closest current approved asset for that page's purpose. Keep genuine product and interface screenshots where they document real features. Use the horizontal logo for brand identity, the square approved app icon for page/app icons, and relevant current imagery for covers.

When this skill is invoked, perform the role sequence above internally as needed; the user should not need to request BrandKit, Taste, or Impeccable separately.

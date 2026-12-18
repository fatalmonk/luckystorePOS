# Lucky Store Brand Kit — Asset Structure & Handoff
> **Generated:** June 2026  
> **For:** Social media marketing team, designers, print vendors  
> **Location:** `brand/` directory in repo

## What Exists

The Lucky Store brand kit lives in `brand/` and `docs/`:

| Path | Contents |
|------|----------|
| `brand/README.md` | Master handoff for marketing team: logo specs, caption templates, WhatsApp broadcast copy, seasonal calendar |
| `brand/assets/logo/svg/` | 3 SVG logo variants (primary, mark-only, inverse) |
| `brand/assets/logo/pngs/` | PNG exports @1x, @2x, @3x for apps, social, print |
| `brand/assets/logo/canva-svg/` | Canva-optimized SVG + README for upload steps |
| `brand/assets/social-posts/` | AI-generated sample posts (Instagram feed, stories, WhatsApp status) |
| `docs/BRAND_GUIDELINES.md` | Full brand bible: voice, tone, photo style, print collateral specs, seasonal calendar |
| `docs/DESIGN_SYSTEM.md` | Technical tokens for developers: colors, typography, spacing, components |

## Logo Variants

| Variant | File | Best For |
|---------|------|----------|
| **Primary** | `lucky-store-primary.{svg,png}` | Website header, merch, signage |
| **Mark only** | `lucky-store-mark.{svg,png}` | App icon, favicon, social avatar |
| **Inverse** | `lucky-store-inverse.{svg,png}` | Dark backgrounds, terracotta surfaces |

### Specs (Final Approved Design)
- **Concept:** Flat terracotta trapezoid bag with white serif "L", green leaf behind arch handle, bold "LUCKY STORE" wordmark below
- **Colors:**
  - Bag: `#C75B3A` terracotta
  - Background: `#FAF0E6` cream
  - Letter "L": `#FFFFFF` white with top serif slab
  - Leaf: `#7CB342` green, vein `#9CCC65`
  - Handle attachment dots: `#8B3A22` dark terracotta
  - Wordmark: `#C75B3A` terracotta
- **Clear space:** Equal to height of the "L" in all directions
- **Min sizes:** 48dp (app), 150px (social avatar), 15mm (receipt), 20mm (bag)

### Incorrect Usage
- Do NOT use the old AI-generated concepts (rounded bag, gradient, Script L)
- Do NOT stretch, rotate, or recolor arbitrarily
- Do NOT place on busy photos without a safe zone circle
- Do NOT mix app UI terracotta (`#dc5f3b`) with logo terracotta (`#C75B3A`) on same asset

## Social Post Templates

| # | Post | Format | Dimensions | Channel |
|---|------|--------|------------|---------|
| 1 | Fresh vegetables hero | Square | 1080×1080 | Instagram Feed |
| 2 | Daily essentials | Square | 1080×1350 | Instagram Feed |
| 3 | Free delivery promo | Illustration | 1080×1080 | Facebook/IG |
| 4 | Palong shak story | Portrait | 1080×1920 | Instagram Story |
| 5 | Today's pick | Portrait | 1080×1920 | WhatsApp Status |

## Canva Workflow

1. Upload `lucky-store-canva.svg` → Ungroup
2. Replace fonts: Inter → **Montserrat Bold**, Hind Siliguri → similar
3. Lock logo layer, design on top
4. Add warm color swatches to Document Colors

## Handoff Checklist

When delivering brand assets to a new team member or vendor:

- [ ] Share `brand/README.md` as the entry point
- [ ] Include all PNGs (especially @2x for social, @3x for iOS)
- [ ] Include SVGs for any scaling/printing needs
- [ ] Point to `docs/BRAND_GUIDELINES.md` for voice, tone, photo rules
- [ ] Point to `docs/DESIGN_SYSTEM.md` for code tokens
- [ ] Share social links: `facebook.com/luckystore1947`, `instagram.com/luckystore1947`

## Seasonal Campaigns (Update as Needed)

| Occasion | Month | Hero Product | Hashtag |
|----------|-------|--------------|---------|
| Ramadan | Mar–Apr | Dates, iftar bundles | `#RamadanSpecial` |
| Eid-ul-Fitr | Shawwal | Meat, sweets, dry fruits | `#EidWithLucky` |
| Pohela Boishakh | Apr 14 | Hilsha, panta bhat | `#BoishakhFresh` |
| Summer Fruits | May–Jul | Mango, litchi, jackfruit | `#SummerMango` |
| Monsoon | Jun–Aug | Ginger, turmeric | `#RainOrShine` |
| Winter Veggies | Nov–Jan | Cauliflower, carrots | `#WinterHarvest` |

---

*Last updated by: Agent session, June 2026*

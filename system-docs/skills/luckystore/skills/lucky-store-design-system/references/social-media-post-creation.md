# Social Media Post Creation — Brand-Aligned Workflow

## User Preference: Real Photos Over AI-Generated Packaging

When creating social media posts for Lucky Store 1947:
- **ALWAYS use real product photos** (e.g., Polar Icecream partnership assets, catalog-images/ folder)
- **NEVER AI-generate branded packaging** — diffusion models hallucinate logos, Bengali text, and product designs. The generated Robusto Kunafa post invented fictional Bengali branding instead of using the real Polar product image.
- The correct workflow: **HTML template + real product compositing** > pure AI generation for any post featuring real brand partnerships.

## Chaldal/Pandamart-Style Promotional Flyers

The user explicitly prefers Bangladeshi grocery promotional flyer format:
- Product grid layout (2 columns, multiple rows)
- Bengali discount badges: `৳ X ছাড়`, `X% ছাড়`
- Left sidebar with featured deals (larger cards, red discount ribbons)
- Brand header bar in Saffron `#f0c444` with Lucky Store wordmark
- Dark footer with WhatsApp CTA

## Template Spec

Build as HTML with:
- Canvas: 1080px wide (Facebook/Instagram feed)
- Fonts: Geist + Noto Sans Bengali (Google Fonts)
- Colors: Bone `#FDFBF7` bg, Saffron `#f0c444` header, Deep Night `#0B0B0D` text, Red `#E34234` discount badges
- `contenteditable` text fields for live editing in browser
- Product image picker modal — click any product photo to open a gallery of real catalog images
- **PNG export via html2canvas** — pre-loads all images before capture, renders at 2× resolution (2160px)

## Logo Format

Match the storefront Logo component exactly:
- `LUCKY STORE` — Geist Black, uppercase, tight tracking
- Saffron dot `●` (`#f0c444`) as the `O` replacement
- `1947` — Geist Mono, warm grey `#6B6B6B`

Example HTML:
```html
<div style="display:flex;align-items:center;gap:10px;">
  <span style="font-size:48px;font-weight:900;letter-spacing:-0.04em;text-transform:uppercase;">LUCKY STORE</span>
  <span style="width:16px;height:16px;border-radius:50%;background:#f0c444;"></span>
  <span style="font-family:'Geist Mono',monospace;font-size:28px;color:#6B6B6B;">1947</span>
</div>
```

## Example Layout Structure

```
┌─ [SAFFRON HEADER] ─────────────────────────────┐
│ LUCKY STORE ● 1947    এই সপ্তাহের সেরা ডিল      │
├─ [FEATURED DEALS] │ [PRODUCT GRID] ────────────┤
│                   │ ┌─────┐ ┌─────┐            │
│  [PRODUCT IMG]    │ │IMG  │ │IMG  │            │
│  ৳ ৬০ ছাড়        │ │NAME │ │NAME │            │
│  ৳৩৬০ (was ৳৪২০)   │ │PRICE│ │PRICE│            │
│                   │ └─────┘ └─────┘            │
├─ [DARK FOOTER] ────────────────────────────────┤
│ 🛵 Same Day Delivery  📞 WhatsApp: +88017...   │
└────────────────────────────────────────────────┘
```

## Folder Structure for Social Content

```
lucky-store-brand-guidelines/
├── social-media-post/
│   ├── weekly-deals-flyer.html      # Main HTML template
│   └── [product-name]-facebook.png  # Exported PNGs
```

## Export Workflow

1. Replace placeholder `src` attributes with real product photos (from `catalog-images/`)
2. Edit prices/discounts inline (all text is `contenteditable`)
3. Click "Download as PNG" — uses html2canvas at 2× resolution
4. Or use browser print → Save as PDF

## Color Variants

The base flyer uses the **Saffron + Bone** palette. For themed campaigns (e.g. Ice Cream Summer), swap to a more vibrant gradient palette while keeping the same layout engine:

| Role | Saffron (Default) | Vibrant Gradient (Ice Cream / Summer) |
|------|-------------------|--------------------------------------|
| Page bg | `#FDFBF7` | `#FFF5F7` (ice-pink) |
| Header bg | `#FFF8E1` (saffron muted) | `linear-gradient(135deg, #FF2E7D 0%, #FF6B35 50%, #FFB347 100%)` |
| Accent / borders | `#f0c444` | `#FF2E7D` (electric pink) |
| Border | `#E8E4DC` | `#FFC2D4` (pink tint) |
| Discount ribbon | `#E34234` | `linear-gradient(90deg, #FF1744, #FF2E7D)` |
| Success | `#16A34A` | `#00C853` (neon green) |
| Body bg | `#d6d2cc` | `linear-gradient(135deg, #FFE8E0 0%, #FFD6E5 50%, #E6F4FF 100%)` |

**Header effects:**
- Add `::before` and `::after` pseudo-elements with large blurred white circles for a frosted-glass depth effect
- Brand text switches to white with subtle `text-shadow`
- The saffron dot gets a glow shadow: `box-shadow: 0 0 12px rgba(255,107,53,0.6)`

**Card effects:**
- Featured cards: `border: 3px solid var(--ice-accent)`, lift `-4px` on hover with pink glow shadow
- Product cards: pink border on image wraps, lift `-3px` on hover
- Footer: dark gradient `linear-gradient(135deg, #0B0B0D 0%, #2D1B2E 100%)` with a 3px gradient top border strip

## Product Catalog Integration

The template's image picker modal loads from `catalog-images/descriptive-named/` and `catalog-images/`. Maintain a `products` array in JS mapping display names to file paths:

```js
const products = [
  { name: "ACI Chinigura Rice", src: "../../catalog-images/descriptive-named/ACI_Chinigura_Premium_1kg.webp" },
  { name: "Dano Milk Powder", src: "../../catalog-images/descriptive-named/Dano_Full_Cream_Milk_Powder_..." },
  // ... 24+ items
];
```

### Ice Cream Campaign Catalog

For the Polar + Savoy ice cream campaign, the catalog lives under `catalog-images/polar/` and `catalog-images/savoy-*.jpeg`. Known image mappings:

| Product Name | Image File |
|--------------|-----------|
| Polar Robusto | `polar/Robusto-Vanilla.webp`, `polar/Robusto-Chocolate.webp`, `polar/Robusto-Salted-Caramel.webp`, `polar/Robusto-Kunafa.webp` |
| Polar Chocodelight | `polar/cone-chocodelight.webp` |
| Polar Chocobar | `polar/chocobar-vanilla.webp` |
| Polar Ice Lolly (Orange) | `polar/ice-lolly-orange.webp` |
| Polar Ice Lolly (Lemon) | `polar/ice-lolly-lemon.webp` |
| Polar Sar Malai | `polar/shormalai.webp` |
| Polar Essora | `polar/Essora-Mixed-Berry.webp` |
| Polar Carnival Vanilla | `polar/cone-carnival-vanilla.webp` |
| Polar Carnival Butterscotch | `polar/cone-carnival-butterscotch.webp` |
| Polar Hazelnut | `polar/cone-carnival-hazelnut.webp` |
| Polar Tornado | `polar/stick-tornado-strawberry.webp`, `polar/stick-tornado-mango.webp`, `polar/tornado-green-apple.webp` |
| Polar Crunchy | `polar/crunchy.webp` |
| Savoy Discone | `savoy-discone.webp` |
| Savoy Lolly | `savoy-lolly.jpeg` |
| Savoy Lemon Lolly | `savoy-lemon-lolly.jpeg` |

Items without dedicated images (Tubs: 1/2L Normal, 1/2L Kheer, 1L Regular/Double Sundae/Mango/Coffee/Red Velvet/Zafran Malai/Kheer/Doi; Cups: Premium Cup, Mango/Chocolate Cup; Sticks: Shell N Core, Malai) fall back to placeholder images in the picker.

- **DON'T use the old `LUCKY ST O RE` logo** (stylized O). The storefront uses the dot variant: `LUCKY STORE ● 1947`
- **DON'T use bright Saffron `#f0c444` as the header background** — it's too aggressive. Use the lighter `accent-muted` `#FFF8E1` for header backgrounds; keep `#f0c444` for the dot and small accent elements
- **DON'T trust `window.print()` for PNG export alone** — it produces PDF, not PNG. Always implement html2canvas for true PNG download
- **DON'T leave placeholder `via.placeholder.com` images** in the template before handing it to the user — populate with real catalog images or explain they need replacement
- **DON'T generate AI images of branded products** — the user's Polar partnership means real Polar packaging must be used. AI-generated substitutes violate brand partnership integrity

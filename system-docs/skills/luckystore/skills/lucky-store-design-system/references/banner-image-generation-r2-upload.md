# Banner Image Generation & R2 Upload Workflow

## When to Use

When the user asks for a new promotional banner image for a category or campaign, and no suitable existing image exists in R2.

## Step-by-Step

### 1. Generate with FAL (via image_generate tool)

```tsx
image_generate({
  prompt: "A warm, editorial grocery store promotional banner for \"Cooking Needs\" — featuring cooking oils, spices in jars, rice grains, and fresh ingredients arranged beautifully on a warm kitchen surface. Warm golden and saffron tones (#f0c444), soft natural lighting, shallow depth of field. Clean composition with space on the right side for text overlay. Shot from above at a slight angle. Premium food photography style, not cluttered. Dark wood surface, warm ambient light. 16:9 landscape aspect ratio suitable for a website hero banner.",
  aspect_ratio: "landscape"
})
```

**Prompt guidelines for Lucky Store banners (split-layout, text-overlay model):**

The HeroBanner overlays headline + CTA via HTML on top of the image. The image itself must NOT contain text — FLUX will happily bake in fake headlines ("Snacks & Treats", "Lucky Store") that clash with the HTML overlay. This took two regeneration rounds to learn.

**Critical prompt pattern — explicit no-text directive:**

```
COMPLETELY BLANK clean cream/white background on the LEFT HALF — absolutely no text,
no letters, no logos, no words, no typography of any kind. The LEFT HALF is pure empty
negative space for later text overlay. On the RIGHT HALF only: <products>.
ABSOLUTELY NO TEXT ANYWHERE IN THE IMAGE.
```

- **Left half = clean canvas** for HTML text overlay (headline, subtitle, CTA button)
- **Right half = product collage** (the visual interest)
- Always mention "warm golden and saffron tones (#f0c444)" for brand consistency
- "Premium food photography style, not cluttered" — avoid busy compositions
- "16:9 landscape aspect ratio" — matches the hero banner dimensions
- Include specific product types relevant to the category (oils, spices, rice for cooking; chips, chocolates for snacks; etc.)

**Acceptable: AI-generated text on product packaging** (bags, wrappers, jars) is unavoidable — FLUX produces gibberish brand names ("Lucky", "Snacky", "Choc Olate") on packaging. This is fine because the HTML overlay sits on the clean left half, not on the products. Only require NO text on the background/canvas.

**Verify with vision_analyze before shipping:** check (a) left half is clean/empty, (b) products are on the right, (c) no baked-in headline text on the canvas. If the model baked in a headline, regenerate with stronger "ABSOLUTELY NO TEXT ANYWHERE IN THE IMAGE" emphasis.

**Local vs R2 image paths:** Banners can be served from either R2 (`https://images.luckystore1947.com/banners/promo_*.webp`) or local (`/banners/promo_*.webp` under `apps/customer_storefront/public/images/banners/` — note the local directory is still `public/images/` but the `img()` path must use `/banners/` to match the CDN prefix). **Always use `/banners/` in `img()` calls** — `img('/images/foo.webp')` works locally (because `public/images/foo.webp` exists) but 404s in production (because the R2 bucket has no `/images/` prefix). When using local paths during iteration, copy the file to `public/images/banners/foo.webp` and reference `img('/banners/foo.webp')` — or just upload to R2 and skip local entirely.

### 2. Download the generated image

```bash
curl -L -o /tmp/promo_<category>.png "<fal_output_url>"
```

### 3. Convert to WebP

Use `cwebp` (available via Homebrew: `brew install webp`):

```bash
cwebp -q 85 /tmp/promo_<category>.png -o /tmp/promo_<category>.webp
```

- `-q 85` = quality 85 (good balance of size vs quality)
- Target size: ~75KB for a 1024×576 banner

### 4. Upload to R2

```bash
cd "/Users/mac.alvi/Desktop/Projects/Lucky Store"
npx wrangler r2 object put lucky-store-images/banners/promo_<category>.webp --file /tmp/promo_<category>.webp --remote
```

The public URL will be: `https://images.luckystore1947.com/banners/promo_<category>.webp`

**For responsive variants** (`_400/_600/_800/_1200`), upload each one — the CDN does not auto-generate variants:
```bash
for size in 400 600 800 1200; do
  npx wrangler r2 object put "lucky-store-images/banners/promo_<category>_${size}.webp" \
    --file "/tmp/promo_<category>_${size}.webp" --remote
done
```

**Verify the upload actually landed** (wrangler silently skips on relative-path errors):
```bash
curl -s -o /dev/null -w "%{http_code}" "https://images.luckystore1947.com/banners/promo_<category>.webp"
# 200 = OK, 404 = upload failed — check --file path is ABSOLUTE
```

### 5. Update the code

Update the HeroBanner slides array in `HomeShell.tsx` (or `CategoryShell.tsx`) to reference the new image:

```tsx
{
  image: 'https://images.luckystore1947.com/banners/promo_cooking_new.webp',
  title: 'Cooking Essentials',
  subtitle: 'Oils, spices, rice & everything for your kitchen',
  badge: 'Daily Needs',
  ctaText: 'Shop Cooking',
  ctaHref: '/category/cooking-needs',
},
```

### 6. Verify

```bash
cd apps/customer_storefront && npm run typecheck
```

## Naming Convention

- New/replacement banners: `promo_<category>_new.webp` (to avoid overwriting existing ones)
- Original banners: `promo_<category>.webp`
- Hero-specific: `hero_<name>_banner.webp`

## Pitfalls

- **DON'T use `sips` for WebP conversion on macOS** — it doesn't support WebP output. Use `cwebp` instead.
- **DON'T forget `--remote` flag on wrangler** — without it, the upload goes to local dev R2, not production.
- **DON'T use relative `--file` paths with wrangler** — `npx wrangler r2 object put bucket/key --file=relative.webp --remote` silently fails with "The file does not exist" (exits 1 but easy to miss in batch loops). Always pass an ABSOLUTE path: `--file="/Users/mac.alvi/Desktop/Projects/Lucky Store/.../foo.webp"`. Verify the upload landed by `curl`-ing the CDN URL — a 404 means the upload never happened, even if wrangler printed "Upload complete." in earlier runs.
- **DON'T use `img('/images/...')` in code** — the CDN has no `/images/` prefix. Always use `/banners/` (or `/categories/`) in `img()` calls. The local `public/images/` directory is a dev fallback only.
- **DON'T overwrite existing banners** — use `_new` suffix so the old one remains as fallback.
- **DON'T generate images with AI-generated product packaging** — Lucky Store has a Polar Icecream partnership and must use real product photos. The banner should show ingredients/raw materials, not branded packaging.
- **DON'T forget to upload responsive variants** — the R2 CDN does not auto-generate `_400/_600/_800/_1200` sizes. If the code references `srcSet` with those variants, each must be uploaded individually.

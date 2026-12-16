# Next.js Image Fallback Patterns — When `next/image` Fails and Plain `<img>` Wins

> Worked example: Lucky Store customer_storefront, 2026-07-10
> Problem: Product images in `ProductCard` and `ProductClient` were dimmed/ghosted because a category-placeholder SVG sat at 40% opacity behind every image.

## The Two Approaches

| Approach | Best For | Pitfall |
|----------|----------|---------|
| **Next.js `<Image>`** | Optimized above-the-fold images, responsive layouts, automatic WebP/AVIF | Requires domain whitelist in `next.config.js`; can 405 on HEAD requests from some origins; may break if image host blocks the optimizer |
| **Plain `<img>`** | Product catalogs with mixed image sources (Supabase + R2), `object-contain` on transparent backgrounds, when the optimizer is unreliable | No automatic sizing; must handle `onError` manually |

## Root Cause: Always-Visible Placeholder + `object-contain`

The storefront's original `ProductCard.tsx` rendered a category-placeholder SVG at 40% opacity **behind** the product image:

```tsx
// BROKEN — placeholder always visible, image dimmed
<div className="relative ...">
  <div className="absolute inset-0 flex items-center justify-center opacity-40">
    <CategoryPlaceholder category={category} />
  </div>
  {image_url && (
    <Image
      src={image_url}
      alt={name}
      fill
      className="object-contain p-3"   // image doesn't cover container → placeholder shows through
    />
  )}
</div>
```

With `object-contain`, the product image (often with a white or transparent background) does **not** fill the container. The 40%-opacity placeholder SVG shows through the empty space, making every image look dimmed.

## The Fix: Conditional Placeholder + Plain `<img>`

Switch to plain `<img>` (same as admin portal) and only show the placeholder when the image is absent or fails to load:

```tsx
// ProductCard.tsx — fixed
<div className="relative w-full h-28 ... bg-stone-50/40">
  {image_url ? (
    <img
      src={image_url}
      alt={name}
      className="w-full h-full object-contain p-3"
      loading={priority ? 'eager' : 'lazy'}
      onError={(e) => {
        e.currentTarget.style.display = 'none';
        const placeholder = e.currentTarget.parentElement?.querySelector('[data-placeholder]');
        if (placeholder) placeholder.classList.remove('hidden');
      }}
    />
  ) : null}
  <div data-placeholder className={`absolute inset-0 flex items-center justify-center ${image_url ? 'hidden' : 'opacity-40'}`}>
    <CategoryPlaceholder category={category} />
  </div>
</div>
```

**Key changes:**
- `image_url ? <img> : null` — no image element when there's no URL
- Placeholder starts `hidden` when `image_url` exists; revealed only on `onError`
- Plain `<img>` bypasses Next.js image optimization (reliable for mixed Supabase/R2 sources)
- `onError` also removes the `hidden` class from the sibling placeholder via `data-placeholder` selector

## When to Keep `next/image`

Don't blanket-replace all `next/image` usage. Keep it for:
- **Hero banners** (above the fold, `priority`, `fill`, `object-cover`) — see `references/lcp-background-image-fix.md`
- **Promo grid images** (large, single source, controlled aspect ratio)
- **Any image where LCP matters** — the preload scanner + `fetchpriority="high"` is worth the complexity

## Domain Whitelist Checklist

If you stick with `next/image`, verify all image domains are in `next.config.js`:

```js
// next.config.js
images: {
  remotePatterns: [
    { protocol: 'https', hostname: '*.supabase.co' },
    { protocol: 'https', hostname: '*.r2.cloudflarestorage.com' },
    { protocol: 'https', hostname: 'images.luckystore1947.com' },
    { protocol: 'https', hostname: '*.workers.dev' },
  ],
}
```

**Verify live:** `curl -sI "https://your-image-url.webp" | head -1` should return `200`. If it returns `405`, the image host blocks HEAD requests from the Next.js optimizer — switch to plain `<img>` for that source.

## Image Sources in This Project

| Source | URL Pattern | Reliability | Recommendation |
|--------|-------------|-------------|----------------|
| **R2 via Worker** | `https://images.luckystore1947.com/*.webp` | ✅ 200 on GET, 405 on HEAD | Plain `<img>` for product cards; `next/image` OK for hero banners with `unoptimized` fallback |
| **Supabase Storage** | `https://hvmyxyccfnkrbxqbhlnm.supabase.co/storage/v1/object/public/product-images/...` | ✅ 200 on both GET and HEAD | `next/image` works fine |
| **Supabase Storage (old)** | Same but `.jpg`/`.png` instead of `.webp` | ⚠️ May 404 if not migrated | Verify with HEAD before relying on |

## Verification Recipe

```bash
# Check image sources in the DB
node -e "
const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://hvmyxyccfnkrbxqbhlnm.supabase.co', '<anon_key>', { auth: { persistSession: false } });
(async () => {
  const { data } = await supabase.rpc('search_items_pos', { p_store_id: '...', p_query: '', p_category_id: null, p_limit: 1000, p_offset: 0 });
  const withImg = data?.filter(i => i.image_url).length;
  const r2 = data?.filter(i => i.image_url?.includes('luckystore1947')).length;
  const supa = data?.filter(i => i.image_url?.includes('supabase')).length;
  console.log('Total:', data?.length, 'With img:', withImg, 'R2:', r2, 'Supabase:', supa);
})();
"

# Spot-check broken URLs
curl -sI "https://images.luckystore1947.com/SOME-SKU.webp" | head -1
curl -sI "https://hvmyxyccfnkrbxqbhlnm.supabase.co/storage/v1/object/public/product-images/..." | head -1
```

## Summary Decision Tree

```
Is the image above the fold and LCP-critical?
  → YES → Use next/image with priority + fill + object-cover
  → NO  →
    Is the image object-contain on a non-white/non-transparent background?
      → YES → Hide placeholder initially; plain <img> with onError fallback
      → NO  →
        Does the image source return 405 on HEAD requests?
          → YES → Plain <img> (next/image optimizer will fail)
          → NO  → next/image is fine
```

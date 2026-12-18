# R2 CDN Image 404 in Development

## Symptom
Browser Network tab shows `404 Not Found` for images served from `images.luckystore1947.com`, even though the image files exist locally in `public/banners/` or `public/images/`.

## Root Cause

`apps/customer_storefront/app/lib/imageUrl.ts` prefixes every image path with `NEXT_PUBLIC_IMAGE_BASE_URL`:

```typescript
const BASE = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL ?? '').replace(/\/$/, '');
export function img(path: string): string {
  if (!BASE) return path;   // local dev fallback
  return `${BASE}${path}`;  // production CDN
}
```

When `NEXT_PUBLIC_IMAGE_BASE_URL=https://images.luckystore1947.com` is set in `.env.local`, even local dev requests hit the production R2 Worker. If the file hasn't been uploaded to R2, you get a 404 — even though the file is right there in `public/banners/`.

## Verification Steps

1. **Confirm local file exists:**
   ```bash
   ls apps/customer_storefront/public/banners/promo_*.avif
   ```

2. **Confirm it's missing from R2:**
   ```bash
   curl -s -o /dev/null -w "%{http_code}" \
     "https://images.luckystore1947.com/banners/promo_buldak.avif"
   # 404 = not in R2
   ```

3. **Check the environment variable:**
   ```bash
   grep NEXT_PUBLIC_IMAGE_BASE_URL apps/customer_storefront/.env.local
   ```

## Fix Options (ranked by use case)

| # | Approach | When to use | Command / Change |
|---|----------|-------------|-----------------|
| 1 | **Unset `NEXT_PUBLIC_IMAGE_BASE_URL` in dev** | Most common — you want local files during development | Comment out or delete the line in `.env.local`. `img()` will return raw local paths and Next.js serves from `public/`. |
| 2 | **Upload missing file to R2** | You need to test the CDN/Worker behavior in dev, or the file should be live in production too | `npx wrangler r2 object put lucky-store-images/banners/promo_buldak.avif --file="$(pwd)/apps/customer_storefront/public/banners/promo_buldak.avif" --remote` |
| 3 | **Make `imageUrl.ts` env-aware** | You want a permanent fix that never requires manual toggling | Change `const BASE = ...` to `process.env.NODE_ENV === 'production' ? process.env.NEXT_PUBLIC_IMAGE_BASE_URL : ''` |

## Related Pitfalls

- **Wrong prefix:** `img('/images/foo.webp')` 404s in production because R2 has no `/images/` prefix. Use `/banners/` or `/categories/`.
- **Case sensitivity:** R2 keys are case-sensitive. `promo_buldak.avif` ≠ `promo_Buldak.avif`.
- **wrangler `--remote` required:** Without it, uploads go to local simulation only.
- **wrangler `--file` needs absolute path:** Relative paths silently fail with "file does not exist".

## Reference
- `app/lib/imageUrl.ts` — the `img()` and `srcSet()` helpers
- `references/banner-image-generation-r2-upload.md` — full upload workflow

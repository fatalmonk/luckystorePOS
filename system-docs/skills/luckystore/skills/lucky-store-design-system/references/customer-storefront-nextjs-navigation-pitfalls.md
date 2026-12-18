# Customer Storefront Next.js Navigation Pitfalls

Session: 2026-07-21 — Homepage audit + fixes for Lucky Store customer_storefront.

## Pitfall: window.location.pathname in client components

**Problem:** Using window.location.pathname inside Next.js client components causes full page reloads when combined with router.push(), destroying SPA state and cart context.

**Found in:** CategorySwimlanes.tsx (BrandFilterBar handleClick)

**Fix:** Import usePathname from next/navigation and declare it inside the component scope:

```tsx
import { useRouter, useSearchParams, usePathname } from 'next/navigation';

function BrandFilterBar({ products, selectedBrand }) {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname(); // declare here
  // ...
  const handleClick = (brand: string | null) => {
    const nextParams = new URLSearchParams(params?.toString() ?? '');
    if (brand) nextParams.set('brand', brand);
    else nextParams.delete('brand');
    router.push(`${pathname}${nextParams.toString() ? `?${nextParams.toString()}` : ''}`, { scroll: false });
  };
}
```

**Key rule:** Always use usePathname() from next/navigation in customer_storefront client components. Never touch window.location.

---

## Pitfall: Invalid link rel=preload inside picture

**Problem:** link elements are metadata elements and must live inside head. Nesting them inside picture is invalid HTML and has no effect (or causes hydration mismatch in React/Next.js).

**Found in:** updated/HeroBanner.tsx inside the slide map's picture block.

**Fix:** Remove the link rel=preload elements from inside picture. Preloading is already handled at the server level in page.tsx via link tags in the head.

**Key rule:** Never render link tags inside component bodies. If you need preload for LCP images, do it in the server page's head (or use next/head / metadata APIs), never inside picture or other body content.

---

## Verification commands

After making navigation or markup changes in customer_storefront:

```bash
# TypeScript check
cd apps/customer_storefront && npx tsc --noEmit

# Or from repo root
npx tsc --noEmit --project apps/customer_storefront/tsconfig.json
```

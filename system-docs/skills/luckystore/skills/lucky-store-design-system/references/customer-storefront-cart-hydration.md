# Customer Storefront — Cart Hydration & State Patterns

## The Dual-Guard Anti-Pattern (Fixed)

`useCart.ts` had two independent hydration flags doing the same job:
- `isLoaded` — set true after localStorage load
- `mounted` — set true after first effect

Both gated the same display logic (`displayCart = mounted ? cart : []`), creating
redundant re-renders and confusion. **Fix: use a single `hydrated` flag.**

### Correct Pattern

```ts
const [hydrated, setHydrated] = useState(false);

useEffect(() => {
  try {
    const saved = localStorage.getItem(CART_KEY);
    if (saved) setCart(JSON.parse(saved));
  } catch (e) { console.error('Failed to load cart:', e); }
  setHydrated(true);
}, []);

// Before hydration: return zeros/empty to avoid SSR mismatch
const safeCart = hydrated ? cart : [];
const totalItems = hydrated ? cart.reduce((sum, i) => sum + i.qty, 0) : 0;
```

### Key Rules
- `useEffect` only runs client-side — no `typeof window === 'undefined'` check needed inside it
- All derived values (subtotal, deliveryFee, discount, total) must gate on the same `hydrated` flag
- Return `isLoaded: hydrated` so consumers (HeaderCartButton, etc.) can use it instead of their own `mounted` state

## Consumer Anti-Pattern: Local `mounted` Duplication

`HeaderCartButton.tsx` had its own `const [mounted, setMounted] = useState(false)`
with `useEffect(() => setMounted(true), [])` — duplicating the cart hook's hydration.

**Fix:** Use `isLoaded` from `useCartContext()` directly. Single source of truth.

```ts
// ❌ Don't do this in consumers
const [mounted, setMounted] = useState(false);
useEffect(() => setMounted(true), []);

// ✅ Use the context value
const { totalItems, isLoaded } = useCartContext();
```

## Search Navigation: router.push vs window.location.href

`updated/Header.tsx` used `window.location.href = '/category?q=...'` for search
navigation, causing full page reloads that destroy SPA state and cart context.

**Fix:** Always use `router.push()` from `next/navigation` in client components.

This applies to ALL navigation in customer_storefront client components —
search submit, suggestion click, any programmatic navigation.

## Price Formatting Threshold

`formatBdt()` had `> 0.001` as fractional detection threshold, meaning values like
`12.4999` were treated as integers and rounded to `৳12`.

**Fix:** Use `> 0.005` — anything closer than half-paisa to the nearest taka is an integer.

```ts
const rounded = Math.round(value);
const isFractional = Math.abs(value - rounded) > 0.005;
```

## Free Delivery Constants

Cart state had magic numbers `500` (threshold) and `40` (fee) scattered inline.
Extracted to named constants:

```ts
const FREE_DELIVERY_THRESHOLD = 500;
const FREE_DELIVERY_FEE = 40;
```

These match the `DeliveryProgress` component's threshold (`FREE_DELIVERY_THRESHOLD = 500`
in `DeliveryProgress.tsx`). If one changes, both must change.

## Files in the Cart State Chain

| File | Role |
|------|------|
| `app/hooks/useCart.ts` | Core cart hook — localStorage, derived totals |
| `app/components/CartProvider.tsx` | Context wrapper, passes useCart return through |
| `app/components/HeaderCartButton.tsx` | Header cart badge + bounce + CartSheet trigger |
| `app/components/BottomNavCartPill.tsx` | Floating pill with total + CartSheet trigger |
| `app/components/CartSheet.tsx` | Bottom-sheet modal with items, qty, checkout CTA |
| `app/components/DeliveryProgress.tsx` | Free-delivery progress bar on homepage |
| `app/components/ActiveLink.tsx` | Bottom nav cart badge count |
| `app/cart/page.tsx` | Full cart page |
| `app/checkout/page.tsx` | Checkout flow (consumes cart context) |
| `app/components/updated/Header.tsx` | Search header with navigation |
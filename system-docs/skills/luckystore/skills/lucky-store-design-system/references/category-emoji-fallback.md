# Category Emoji Fallback Alignment

## Context
`categories.emoji` in Supabase is sparse — only a few rows have real emojis, rest are `📦`. `admin_web` masks this with `getCategoryDisplay()` in `CategoryThumbnailGrid.tsx`, mapping keywords from category name to deterministic icons.

## Rule
`customer_storefront` must mirror this fallback so both apps show identical category emojis.

## Reference Implementation
```ts
// apps/customer_storefront/app/lib/products.ts
function getCategoryEmoji(name: string, dbEmoji?: string | null): string {
  // Treat the DB placeholder 📦 as missing, so we derive from category name.
  if (dbEmoji && dbEmoji.trim() && dbEmoji !== '📦') return dbEmoji;

  const words = name.toLowerCase().trim().split(/\s+/);
  const iconMap: Record<string, string> = {
    fruit: '🍎', apple: '🍎', veg: '🥦', vegetable: '🥦', produce: '🥦',
    bakery: '🥐', bread: '🥐', cake: '🎂', baking: '🧁',
    dairy: '🥛', milk: '🥛', cheese: '🧀', egg: '🥚', eggs: '🥚',
    drink: '🥤', beverage: '🥤', juice: '🧃', water: '💧', beverages: '🥤',
    clean: '🧹', cleaning: '🧼', household: '🏠',
    pharma: '💊', medicine: '💊', health: '❤️', personal: '🧴', care: '🧴',
    pet: '🐶', animal: '🐱', pest: '🐀',
    toy: '🧸', game: '🎮', baby: '👶',
    snack: '🍿', chip: '🍪', biscuit: '🍪', cookies: '🍪', chocolates: '🍫', candies: '🍬', ice: '🍦', cream: '🍦',
    packaged: '🥡', food: '🍽️',
    rice: '🍚', grain: '🌾', flour: '🌾',
    oil: '🛢️', spice: '🌶️', masala: '🌶️', condiment: '🥫', cooking: '🍳',
    meat: '🍗', chicken: '🐔', fish: '🐟', beef: '🥩',
    frozen: '🧊',
    electronics: '🔌', mobile: '📱',
    tea: '☕', coffee: '☕', cereal: '🥣', breakfast: '🍳',
  };
  for (const word of words) {
    if (iconMap[word]) return iconMap[word];
  }
  return '📦';
}
```

## Pitfalls
- **Don't return `dbEmoji` blindly** — sparse columns often use `📦` as a placeholder. Treat it as missing.
- **Match per-word**, not the full phrase. "Personal Care" won't hit keyword `personal` if you `hash.includes('personal')`.
- Keep this map in sync with `admin_web/src/features/products/CategoryThumbnailGrid.tsx` so both apps render identical icons.

## Verification
Check a few live categories against admin_web inventory screen. Mismatches mean the keyword map is incomplete or the placeholder check is wrong.
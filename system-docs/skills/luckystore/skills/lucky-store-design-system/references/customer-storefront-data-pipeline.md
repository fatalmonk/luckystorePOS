# Customer Storefront Data Pipeline

## search_items_pos RPC

The storefront fetches all products via `supabase.rpc('search_items_pos', { ... })` in `app/lib/products.ts`.

### Parameters

| Param | Type | Purpose |
|-------|------|---------|
| `p_store_id` | uuid | Lucky Store = `4acf0fb2-f831-4205-b9f8-e1e8b4e6e8fd` |
| `p_query` | text | Search term (empty = all items) |
| `p_category_id` | uuid | Filter by single category (null = all) |
| `p_limit` | int | **Must exceed total inventory.** Was 200, DB had 534 items → 334 silently missing. Fixed to 1000. |
| `p_offset` | int | Pagination offset (currently 0) |

### Return fields

```
id, mrp, sku, cost, name, brand, price, barcode, category, group_tag,
image_url, short_code, category_id, qty_on_hand
```

- `category` = category **name** (e.g. `"Biscuits & Cookies"`), NOT the slug
- `category_id` = UUID referencing `categories.id`
- `qty_on_hand` = stock level for the store

### Verifying item count

```bash
source .env.local
curl -s -X POST "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/rpc/search_items_pos" \
  -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"p_store_id":"4acf0fb2-f831-4205-b9f8-e1e8b4e6e8fd","p_query":"","p_category_id":null,"p_limit":1000,"p_offset":0}' \
  > /tmp/items.json
python3 -c "import json; print(len(json.load(open('/tmp/items.json'))))"
```

## Category Slug vs Name Mismatch (2026-06-20)

### The Bug

Three independent bugs caused "not all items and categories loading":

1. **`p_limit: 200`** — DB had 534 items, only 200 fetched
2. **`CATEGORY_GROUPS` slugs didn't match DB slugs** — frontend used simplified slugs, DB had `&`-encoded slugs
3. **Client-side filtering compared `p.category` (name) against slugs** — never matched

### DB Category Slugs (actual, from `SELECT slug, category FROM categories`)

| Category Name | DB Slug | Frontend Had |
|---------------|---------|-------------|
| Biscuits & Cookies | `biscuits-&-cookies` | `biscuits-cookies` ❌ |
| Chocolates & Candies | `chocolates-&-candies` | `chocolates-candies` ❌ |
| Tea & Coffee | `tea-&-coffee` | `tea-coffee` ❌ |
| Dairy & Eggs | `dairy-&-eggs` | `dairy-eggs` ❌ |
| Air Freshner | `air-freshner` | `air-freshener` ❌ |
| Rice & Grain | `rice-&-grain` | `rice-grain` ❌ |
| Pest Control | `pest-control` | (missing) ❌ |
| Packaged Food | `packaged-food` | (missing) ❌ |
| Cooking Needs | `cooking-needs` | (was group only, not subcategory) ❌ |

### Fix Applied

1. `p_limit` → 1000 in `products.ts`
2. `CATEGORY_GROUPS` in `types.ts` — all slugs updated to match DB exactly
3. `CategorySwimlanes.tsx` line 105 — lookup category name from slug, compare against `p.category` (name) OR `p.category` (slug) for safety
4. `ProductCard.tsx` `CategoryPlaceholder` switch — all cases updated from slug-style to DB category names (e.g. `'biscuits-cookies'` → `'Biscuits & Cookies'`)

### Verification

```bash
# Check all DB category slugs
curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/categories?select=slug,category" \
  -H "apikey: $NEXT_PUBLIC_SUPABASE_ANON_KEY" | python3 -c "
import sys, json
for c in json.load(sys.stdin):
    print(f'  {c[\"category\"]:30s} slug={c[\"slug\"]}')
"

# Diff frontend slugs vs DB slugs
python3 -c "
db = set([...])  # paste DB slugs
fe = set([...])  # paste frontend slugs
print('Frontend NOT in DB:', fe - db)
print('DB NOT in frontend:', db - fe)
"
```

### Prevention

- When adding a new category to the DB, immediately update `CATEGORY_GROUPS` in `types.ts` with the exact slug
- Run the diff script above after any schema change
- The `CategoryPlaceholder` switch should use category **names** since that's what items carry
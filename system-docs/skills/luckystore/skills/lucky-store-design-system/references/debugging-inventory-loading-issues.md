# Debugging Inventory Loading Issues

## Investigation Pattern

When inventory (or any data) fails to load in admin_web, follow this trace:

### 1. Check React Query Hook
**File**: `src/features/inventory/InventoryListPage.tsx`
```tsx
const { data: inventory, isLoading, error, refetch } = useQuery({
  queryKey: ['inventory', storeId],
  queryFn: () => api.inventory.list(storeId!),  // ← Traces to api layer
  enabled: !!storeId,
});
```

### 2. Trace to API Layer
**File**: `src/lib/api.ts` → `src/lib/api/domains/index.ts` → `src/lib/api/domains/inventory.ts`
```ts
export const inventory = {
  list: async (storeId: string) => {
    const { data, error } = await supabase.rpc('get_inventory_list', { p_store_id: storeId });
    if (error) throw error;
    return data;
  },
  // ...
}
```

### 3. Find RPC Definition
**Search**: `grep -r "get_inventory_list" supabase/migrations/`

Most recent definition in `20260530000000_final_dedupe_cleanup.sql`:
```sql
CREATE OR REPLACE FUNCTION public.get_inventory_list(p_store_id uuid)
RETURNS TABLE (...)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT 
        i.id,
        i.name,
        -- ...
    FROM items i
    LEFT JOIN categories c ON c.id = i.category_id
    LEFT JOIN stock_levels sl ON sl.item_id = i.id AND sl.store_id = p_store_id
    LEFT JOIN stock_alert_thresholds sat ON sat.item_id = i.id AND sat.store_id = p_store_id
    WHERE EXISTS (
        SELECT 1 FROM users u 
        WHERE u.auth_id = auth.uid() 
        AND u.tenant_id = i.tenant_id  -- ← Filters by tenant, NOT store
    );
$$;
```

### Key Finding
The `get_inventory_list` RPC:
- ✅ Filters by `tenant_id` (returns only current user's tenant items)
- ❌ Does NOT filter by `store_id` — `p_store_id` is only used for stock JOINs

This means calling `get_inventory_list('store-A')` returns ALL tenant items, not just store-A's items. Items without stock at that store still appear (with qty=0).

### Items Table Structure
From `20231117000000_bootstrap.sql`:
```sql
CREATE TABLE IF NOT EXISTS public.items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku TEXT,
    name TEXT NOT NULL,
    price NUMERIC(12,2),
    cost NUMERIC(12,2),
    category_id UUID REFERENCES public.categories(id),
    -- NOTE: No store_id column — items are tenant-scoped, not store-scoped
    tenant_id UUID,  -- Added later via migrations
    is_active BOOLEAN DEFAULT true
);
```

### Stock Levels Table (Per-Store Inventory)
```sql
CREATE TABLE IF NOT EXISTS public.stock_levels (
    store_id UUID NOT NULL REFERENCES public.stores(id),
    item_id UUID NOT NULL REFERENCES public.items(id),
    qty INTEGER DEFAULT 0,
    reserved INTEGER DEFAULT 0,
    CONSTRAINT stock_levels_pkey PRIMARY KEY (store_id, item_id)
);
```

## Common Issues

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| Inventory empty / no items | `storeId` undefined in AuthContext | Check user has `store_id` in `users` table |
| Items from wrong store showing | RPC returns tenant-scoped items | By design — filter client-side if needed |
| Stock levels all 0 | No stock_levels records for (store_id, item_id) | Add stock via stock adjustment |

## Files in Call Chain

```
InventoryListPage.tsx
  ↓ useQuery(['inventory', storeId])
api.inventory.list(storeId)
  ↓ supabase.rpc('get_inventory_list', { p_store_id: storeId })
supabase/migrations/*_final_dedupe_cleanup.sql
  ↓ items (tenant-scoped) JOIN stock_levels (store-scoped)
```

## Auth Context Dependency
**File**: `src/lib/AuthContext.tsx`

`storeId` comes from `users.store_id`:
```ts
const { data: userRow } = await supabase
  .from('users')
  .select('id, auth_id, tenant_id, store_id, role')
  .eq('auth_id', session.user.id)
  .maybeSingle();
```

If `userRow.store_id` is null, inventory query is disabled (`enabled: !!storeId`).

## Verification Steps

1. Check browser console for Supabase errors
2. Verify `storeId` in React DevTools → AuthContext
3. Test RPC directly in Supabase SQL Editor:
   ```sql
   SELECT * FROM get_inventory_list('your-store-uuid'::uuid);
   ```
4. Check if user has store assignment:
   ```sql
   SELECT store_id FROM users WHERE auth_id = auth.uid();
   ```

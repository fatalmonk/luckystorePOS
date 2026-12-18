# Category Management Page Pattern (Lucky Store admin_web)

Complete CRUD page for hierarchical product categories with tree view, thumbnail upload, and inline stats.

## When to use
Building a category management screen in `apps/admin_web` where store managers need to create, edit, delete, and organize product categories with parent/child relationships.

## File structure

```
src/features/inventory/CategoriesPage.tsx      # Main page
src/lib/api/domains/products.ts                # categories.create/update/remove
src/lib/images.ts                              # uploadCategoryImage()
```

## Data model

The `categories` table has a dual-name quirk:
- `category` — historical canonical column (required, non-null)
- `name` — newer column (nullable)
- When creating/updating via Supabase, set **both** fields to the same value:
  ```ts
  api.categories.create(tenantId, storeId, {
    name: 'Ice Cream',
    category: 'Ice Cream',   // MUST also set this
    slug: 'ice-cream',
    parent_id: null,
    ...
  })
  ```
- The DB `name` field may be null; the UI should fall back to `category` for display.

## Tree view structure

Root categories (no `parent_id`) render as top-level cards. Children indent with a left border:

```tsx
// Recursive component
const CategoryTreeNode: React.FC<{ category: Category; level: number; ... }> = ({
  category, allCategories, level, ...
}) => {
  const children = allCategories.filter(c => c.parent_id === category.id);
  const hasChildren = children.length > 0;
  return (
    <div>
      <Card className={level > 0 ? 'ml-6 border-l-2 border-l-warm-accent/40' : ''}>
        {/* thumbnail or colored emoji icon */}
        {/* name, slug, item count, sub-count, display order */}
        {/* actions: activate/deactivate, edit, delete */}
      </Card>
      {hasChildren && isExpanded && (
        <div className="mt-2 space-y-2">
          {children.map(child => (
            <CategoryTreeNode key={child.id} category={child} level={level + 1} ... />
          ))}
        </div>
      )}
    </div>
  );
};
```

## Stats bar

Show 5 metrics: Total, Active, Inactive, Root, Leaf. Compute reactively from the categories array:

```ts
const stats = useMemo(() => {
  const total = categories.length;
  const active = categories.filter(c => c.active !== false).length;
  const roots = categories.filter(c => !c.parent_id).length;
  const leafs = categories.filter(c => !categories.some(cc => cc.parent_id === c.id)).length;
  return { total, active, inactive: total - active, roots, leafs };
}, [categories]);
```

## Form modal fields

| Field | Type | Notes |
|-------|------|-------|
| Name | string | Required. Auto-generates slug on create. |
| Slug | string | Prefixed with `/` in UI. |
| Parent | select | Only root categories (no parent) shown as options. Prevents cycles. |
| Color | color picker | 16 preset swatches + "no color" option. |
| Emoji | text (max 2 chars) | Optional. Falls back to keyword detection if empty. |
| Display Order | number | For root category ordering. |
| Active | checkbox | Inactive categories hidden from storefront. |
| Thumbnail Image | ImageUploadZone | Uploads to `categories/{storeId}/{categoryId}.webp` via `uploadCategoryImage()`. |

## Image upload integration

The `ImageUploadZone` component expects an `onUpload(file)` callback. For categories, use the dedicated `uploadCategoryImage()`:

```tsx
import { ImageUploadZone } from '../../components/inventory/ImageUploadZone';
import { uploadCategoryImage } from '../../lib/images';

<ImageUploadZone
  currentImageUrl={formData.image_url ?? undefined}
  onUpload={async (file) => {
    const url = await uploadCategoryImage({
      file,
      storeId: storeId!,          // MUST pass storeId for path generation
      categoryId: isEditing ? initialData!.id : crypto.randomUUID(),
    });
    handleChange('image_url', url);
  }}
  onRemove={() => handleChange('image_url', null)}
  size="md"
  showOnHover={false}
/>
```

**Critical:** The modal component must receive `storeId` as a prop — it cannot access React context hooks if the modal is rendered outside the component tree that provides context. Pass it explicitly:

```tsx
<CategoryFormModal
  ...
  storeId={storeId!}
/>
```

## Item count recursion

Count items under a category including all descendants:

```ts
function getCategoryItemCount(categoryId: string, allCategories: Category[], inventoryItems: any[]) {
  let count = inventoryItems.filter(item => item.category_id === categoryId).length;
  const children = allCategories.filter(c => c.parent_id === categoryId);
  for (const child of children) {
    count += getCategoryItemCount(child.id, allCategories, inventoryItems);
  }
  return count;
}
```

## Activation toggle

Use a direct API call (not a mutation hook) for quick toggles so the UI updates immediately:

```ts
const handleToggleActive = (cat: Category) => {
  const nextActive = cat.active === false ? true : false;
  api.categories.update(cat.id, { active: nextActive })
    .then(() => {
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      notify(nextActive ? 'Category activated' : 'Category deactivated');
    })
    .catch(err => notify(err?.message || 'Failed to update', 'error'));
};
```

## Expand/collapse state

Track expanded node IDs in a `Set<string>`. Provide "Expand All" / "Collapse All" toolbar buttons:

```ts
const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
const toggleExpand = (id: string) => {
  setExpandedIds(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
};
```

## Empty state

When no categories exist, show a centered empty state with a large icon, description, and primary CTA button:

```tsx
<Card padding="lg" className="flex flex-col items-center justify-center text-center py-12">
  <div className="w-16 h-16 rounded-full bg-warm-border-warm/50 flex items-center justify-center mb-4">
    <FolderOpen size={32} className="text-warm-muted" />
  </div>
  <h3 className="text-lg font-semibold text-warm-fg mb-1">No categories yet</h3>
  <p className="text-sm text-warm-muted max-w-md mb-4">
    Create your first category to start organizing products.
  </p>
  <Button icon={<Plus size={16} />} onClick={handleAdd}>Add Category</Button>
</Card>
```

## Routing & navigation

Add to `App.tsx` as a lazy-loaded route:

```tsx
const LazyCategoriesPage = React.lazy(() =>
  import('../features/inventory/CategoriesPage').then(m => ({ default: m.CategoriesPage }))
);

<Route path="inventory/categories" element={<LazyRoute><LazyCategoriesPage /></LazyRoute>} />
```

Add to sidebar under Inventory group:

```tsx
{ icon: Warehouse, label: 'Inventory', path: '/inventory', children: [
  { label: 'List', path: '/inventory' },
  { label: 'Categories', path: '/inventory/categories' },
  ...
]}
```

## API layer

Expand the categories API in `lib/api/domains/products.ts`:

```ts
export const categories = {
  list: async () => { ... },
  create: async (tenantId, storeId, category) => { ... },
  update: async (id, updates) => { ... },
  remove: async (id) => { ... },
};
```

Make sure `create` accepts both `name` and `category` (set to the same value) and optional `image_url`.

## Verification
- `npx tsc --noEmit` — check TypeScript
- `npm run build` — check Vite build
- Navigate to `/inventory/categories` — verify tree renders, modals open, CRUD works
- Upload a thumbnail — verify `image_url` saved to DB and displayed in tree
- Create a sub-category — verify it indents correctly under parent
- Delete a category — verify confirmation dialog and post-delete refresh

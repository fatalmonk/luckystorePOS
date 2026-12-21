import { useState, type FormEvent } from 'react';
import type { InventoryItem } from '@/types/inventory';

export interface WishlistDraftUpdates {
  name: string;
  barcode: string | null;
  category_id: string | null;
  image_url: string | null;
  price: number | null;
  cost: number | null;
  mrp: number | null;
}

interface WishlistProductEditorProps {
  item: InventoryItem;
  categories: Array<{ id: string; name: string }>;
  pending: boolean;
  onCancel: () => void;
  onSave: (updates: WishlistDraftUpdates) => void;
}

function optionalMoney(raw: string): number | null {
  if (raw.trim() === '') return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new Error('Enter a non-negative amount or leave the field empty');
  }
  return value;
}

/** Draft-only editor: changes product details, not stock or activation. */
export function WishlistProductEditor({
  item,
  categories,
  pending,
  onCancel,
  onSave,
}: WishlistProductEditorProps) {
  const [name, setName] = useState(item.name);
  const [barcode, setBarcode] = useState(item.barcode ?? '');
  const [categoryId, setCategoryId] = useState(item.category_id ?? '');
  const [imageUrl, setImageUrl] = useState(item.image_url ?? '');
  const [price, setPrice] = useState(item.price?.toString() ?? '');
  const [cost, setCost] = useState(item.cost?.toString() ?? '');
  const [mrp, setMrp] = useState(item.mrp?.toString() ?? '');
  const [validationError, setValidationError] = useState<string | null>(null);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const cleanName = name.trim();
      if (!cleanName) throw new Error('Product name is required');
      onSave({
        name: cleanName,
        barcode: barcode.trim() || null,
        category_id: categoryId || null,
        image_url: imageUrl.trim() || null,
        price: optionalMoney(price),
        cost: optionalMoney(cost),
        mrp: optionalMoney(mrp),
      });
      setValidationError(null);
    } catch (error) {
      setValidationError((error as Error).message);
    }
  };

  const inputClass = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground';
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="wishlist-edit-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <form onSubmit={submit}
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto space-y-4 rounded-xl border border-border bg-surface p-5 shadow-xl">
        <div>
          <h2 id="wishlist-edit-heading" className="text-lg font-semibold text-foreground">Edit wishlist product</h2>
          <p className="break-all text-xs text-muted-foreground">{item.sku} · Inactive until explicitly activated</p>
        </div>
        <label className="block text-sm font-medium text-foreground">
          Product name
          <input aria-label="Wishlist product name" required maxLength={200} className={inputClass}
            value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="block text-sm font-medium text-foreground">
          Barcode (optional)
          <input aria-label="Wishlist barcode" maxLength={100} className={inputClass}
            value={barcode} onChange={(event) => setBarcode(event.target.value)} />
        </label>
        <label className="block text-sm font-medium text-foreground">
          Category
          <select aria-label="Wishlist category" className={inputClass}
            value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">Unassigned</option>
            {categoryId && !categories.some((category) => category.id === categoryId) && (
              <option value={categoryId}>Existing category (unavailable)</option>
            )}
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {([
            ['Selling price', price, setPrice],
            ['Cost', cost, setCost],
            ['MRP', mrp, setMrp],
          ] as const).map(([label, value, setValue]) => (
            <label key={label} className="block text-sm font-medium text-foreground">
              {label}
              <input aria-label={`Wishlist ${label.toLowerCase()}`} type="number" min="0" step="0.01"
                className={inputClass} value={value} onChange={(event) => setValue(event.target.value)} />
            </label>
          ))}
        </div>
        <label className="block text-sm font-medium text-foreground">
          Image URL (optional)
          <input aria-label="Wishlist image URL" className={inputClass}
            value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} />
        </label>
        {validationError && <p role="alert" className="text-sm text-destructive">{validationError}</p>}
        <p className="text-xs text-muted-foreground">
          Saving keeps the product inactive and does not change its stock quantity or SKU.
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" disabled={pending} onClick={onCancel}
            className="rounded-md border border-input px-4 py-2 text-sm text-foreground disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={pending}
            className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">
            {pending ? 'Saving...' : 'Save draft'}
          </button>
        </div>
      </form>
    </div>
  );
}

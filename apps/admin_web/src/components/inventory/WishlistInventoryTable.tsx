import type { InventoryItem } from '@/types/inventory';

interface WishlistInventoryTableProps {
  items: InventoryItem[];
  totalCount: number;
}

/** Inactive wishlist drafts are inspection-only; no stock or activation controls. */
export function WishlistInventoryTable({ items, totalCount }: WishlistInventoryTableProps) {
  return (
    <section aria-label="Wishlist drafts" className="w-full rounded-xl border border-border bg-surface">
      <div className="border-b border-border px-4 py-3">
        <p className="text-sm font-semibold text-foreground">
          Wishlist drafts — {items.length} of {totalCount}
        </p>
        <p className="text-xs text-muted-foreground">
          Inactive products only. Read-only; nothing here is published or restocked.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3">Product</th>
              <th scope="col" className="px-4 py-3">SKU</th>
              <th scope="col" className="px-4 py-3 text-right">On hand</th>
              <th scope="col" className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-border/60">
                <td className="px-4 py-3 font-medium text-foreground">{item.name}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{item.sku}</td>
                <td className="px-4 py-3 text-right tabular-nums">{item.current_qty}</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-muted px-2 py-1 text-xs text-foreground">Inactive</span>
                  {item.current_qty !== 0 && (
                    <span className="ml-2 text-xs text-destructive" role="alert">Stock mismatch</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

import { ExternalLink } from 'lucide-react';
import type { InventoryItem } from '@/types/inventory';
import type { InventoryCompetitorPrice } from '@/lib/api/domains/inventoryTableMetadata';

interface WishlistInventoryTableProps {
  items: InventoryItem[];
  totalCount: number;
  canManage: boolean;
  pendingId?: string | null;
  competitorPrices?: Map<string, InventoryCompetitorPrice>;
  competitorState?: 'loading' | 'error' | 'ready';
  onEdit: (item: InventoryItem) => void;
  onActivate: (item: InventoryItem) => void;
}

function formatBDT(value?: number | null): string {
  return typeof value === 'number' && Number.isFinite(value) ? `৳${value.toLocaleString('en-BD')}` : '—';
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const observed = Date.parse(value);
  return Number.isFinite(observed)
    ? new Date(observed).toLocaleDateString('en-BD', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—';
}

function safeSourceUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

/** Inactive draft list: admin controls are explicit; non-admins can only inspect. */
export function WishlistInventoryTable({
  items, totalCount, canManage, pendingId, competitorPrices, competitorState = 'ready', onEdit, onActivate,
}: WishlistInventoryTableProps) {
  return (
    <section aria-label="Wishlist drafts" className="w-full rounded-xl border border-border bg-surface">
      <div className="border-b border-border px-4 py-3">
        <p className="text-sm font-semibold text-foreground">
          Wishlist drafts — {items.length} of {totalCount}
        </p>
        <p className="text-xs text-muted-foreground">
          Inactive products. Admins may edit drafts or explicitly activate a product; stock is unchanged.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3">Product</th>
              <th scope="col" className="px-4 py-3">SKU</th>
              <th scope="col" className="px-4 py-3 text-right">On hand</th>
              <th scope="col" className="px-4 py-3 text-right">MRP</th>
              <th scope="col" className="px-4 py-3 text-right">Competitor Price</th>
              <th scope="col" className="px-4 py-3">Status</th>
              {canManage && <th scope="col" className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const competitor = competitorPrices?.get(item.id);
              const sourceUrl = safeSourceUrl(competitor?.competitor_product_url);
              return (
                <tr key={item.id} className="border-t border-border/60">
                  <td className="px-4 py-3 font-medium text-foreground">
                    <div className="flex items-center gap-3">
                      {item.image_url?.startsWith('https://') ? (
                        <img
                          src={item.image_url}
                          alt={`${item.name} product image`}
                          loading="lazy"
                          className="h-12 w-12 shrink-0 rounded-lg border border-border bg-white object-contain"
                        />
                      ) : (
                        <div
                          aria-label="No product image"
                          role="img"
                          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-xs text-muted-foreground"
                        >
                          —
                        </div>
                      )}
                      <span>{item.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{item.sku}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{item.current_qty}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatBDT(item.mrp)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {competitorState === 'error' ? (
                      <span className="text-xs text-muted-foreground">Unavailable</span>
                    ) : competitorState === 'loading' ? (
                      <span className="text-xs text-muted-foreground">Loading…</span>
                    ) : competitor ? (
                      <div title={`${competitor.competitor_name} · ${competitor.status} · ${formatDate(competitor.observed_at)}`}>
                        <div className="font-semibold text-foreground">{formatBDT(competitor.competitor_price)}</div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          {competitor.competitor_name}{competitor.status !== 'fresh' ? ` · ${competitor.status}` : ''}
                        </div>
                        {sourceUrl && (
                          <a
                            href={sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(event) => event.stopPropagation()}
                            className="mt-0.5 inline-flex items-center gap-1 rounded text-[11px] font-medium text-text-secondary underline decoration-border-default underline-offset-2 hover:text-text-primary focus:outline-none focus:ring-1 focus:ring-primary focus:ring-offset-1"
                            aria-label={`View source page for ${item.name} on ${competitor.competitor_name}`}
                            title={`View source page: ${sourceUrl}`}
                          >
                            View source <ExternalLink size={11} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground" title="No verified linked competitor price">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-muted px-2 py-1 text-xs text-foreground">Inactive</span>
                    {item.current_qty !== 0 && (
                      <span className="ml-2 text-xs text-destructive" role="alert">Stock mismatch</span>
                    )}
                  </td>
                  {canManage && (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button type="button" disabled={Boolean(pendingId)}
                          aria-label={`Edit ${item.sku}`}
                          onClick={() => onEdit(item)}
                          className="rounded-md border border-input px-3 py-2 text-xs font-medium text-foreground disabled:opacity-50">
                          Edit
                        </button>
                        <button type="button" disabled={Boolean(pendingId)}
                          aria-label={`Activate ${item.sku}`}
                          onClick={() => onActivate(item)}
                          className="rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">
                          {pendingId === item.id ? 'Activating...' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

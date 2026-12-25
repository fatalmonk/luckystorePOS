

import React, { useState } from 'react';
import { Drawer } from '@/components';
import { Button } from '@/components';
import { Edit2, Package, TrendingUp, Trash2, AlertCircle } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/AuthContext';
import { SkeletonBlock } from '@/components';
import { Badge } from '@/components';
import { ConfirmDialog } from '@/components';
import { useNotify } from '@/components';

import type { InventoryItem } from '../../types/inventory';

interface ProductDetailDrawerProps {
  productId: string | null;
  onClose: () => void;
  onEdit: (product: {
    id: string;
    name: string;
    description?: string | null;
    sku?: string | null;
    barcode?: string | null;
    price: number | null;
    cost?: number | null;
    mrp?: number | null;
    category_id?: string | null;
    quantity?: number;
    current_qty?: number;
    category?: string;
    image_url?: string | null;
    [key: string]: any;
  }) => void;
}

export function ProductDetailDrawer({ productId, onClose, onEdit }: ProductDetailDrawerProps) {
  const { storeId } = useAuth();
  const { notify } = useNotify();
  const queryClient = useQueryClient();
  const [showDeactivate, setShowDeactivate] = useState(false);
  
  const { data: product, isLoading: isProductLoading } = useQuery({
    queryKey: ['product', productId],
    queryFn: () => api.products.get(productId!),
    enabled: !!productId,
  });

  // Fetch categories
  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.categories.list(),
  });

  // Fetch stock history
  const stockHistoryQuery = useQuery({
    queryKey: ['stock-history', storeId, productId],
    queryFn: () => api.inventory.history(storeId!, productId!),
    enabled: !!productId && !!storeId,
  });

  // Fetch inventory data for consistent stock display
  const { data: inventoryItem, isLoading: isInventoryLoading, error: inventoryError } = useQuery({
    queryKey: ['inventory', storeId, productId],
    queryFn: () => api.inventory.listForPricing(storeId!).then(items =>
      items.find((item: any) => item.id === productId)
    ),
    enabled: !!productId && !!storeId,
  });


  // Fetch inventory data for consistent stock display
  const { data: inventoryItem, isLoading: isInventoryLoading, error: inventoryError } = useQuery({
    queryKey: ['inventory', storeId, productId],
    queryFn: () => api.inventory.listForPricing(storeId!).then(items =>
      items.find((item: any) => item.id === productId)
    ),
    enabled: !!productId && !!storeId,
  });

  // Show loading skeleton if either product or inventory data is loading
  if (isProductLoading || isInventoryLoading) {
    return (
      <Drawer isOpen={!!productId} onClose={onClose} title="Product Details" className="w-[500px]">
        <div className="flex flex-col gap-4 p-6">
          <SkeletonBlock className="w-full h-32 rounded-lg" />
          <SkeletonBlock className="w-1/2 h-6" />
          <SkeletonBlock className="w-full h-40 rounded-lg" />
        </div>
      </Drawer>
    );
  }

  // Show error state if product failed to load
  if (!product) {
    return (
      <Drawer isOpen={!!productId} onClose={onClose} title="Product Details" className="w-[500px]">
        <div className="flex flex-col items-center justify-center p-12 text-center">
          <AlertCircle className="w-12 h-12 text-text-muted mb-4" />
          <p className="text-text-muted">Product not found</p>
        </div>
      </Drawer>
    );
  }

  // Use inventory data for consistent stock display with proper loading/error handling
  const displayStock = inventoryError ? 'Unknown' : (inventoryItem?.current_qty ?? 0);


  const categoryName = product?.category_id && categories
    ? (categories.find((c: { id: string; name?: string | null; category?: string }) => c.id === product.category_id)?.name
      || categories.find((c: { id: string; name?: string | null; category?: string }) => c.id === product.category_id)?.category
      || 'No Category')
    : 'No Category';

  const deactivateMutation = useMutation({
    mutationFn: () => api.products.remove(productId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      setShowDeactivate(false);
      notify('Product deactivated', 'success');
      onClose();
    },
    onError: (err: unknown) => notify((err as Error).message || 'Failed to deactivate product', 'error'),
  });

  const { data: stockHistory, isLoading: isHistoryLoading } = stockHistoryQuery;



  // Show loading skeleton if either product or inventory data is loading
  if (isProductLoading || isInventoryLoading) {
    return (
      <Drawer isOpen={!!productId} onClose={onClose} title="Product Details" className="w-[500px]">
        <div className="flex flex-col gap-4 p-6">
          <SkeletonBlock className="w-full h-32 rounded-lg" />
          <SkeletonBlock className="w-1/2 h-6" />
          <SkeletonBlock className="w-full h-40 rounded-lg" />
        </div>
      </Drawer>
    );
  }

  // Show error state if product failed to load
  if (!product) {
    return (
      <Drawer isOpen={!!productId} onClose={onClose} title="Product Details" className="w-[500px]">
        <div className="flex flex-col items-center justify-center p-12 text-center">
          <AlertCircle className="w-12 h-12 text-text-muted mb-4" />
          <p className="text-text-muted">Product not found</p>
        </div>
      </Drawer>
    );
  }

  return (
    <Drawer isOpen={!!productId} onClose={onClose} title="Product Details" className="w-[500px]">
      {product ? (
        <div className="flex flex-col gap-6">
          {/* Header Info */}
          <div className="flex items-start gap-4">
            <div className="w-20 h-20 bg-border-light rounded-lg flex items-center justify-center text-text-muted shrink-0 overflow-hidden">
              {product.image_url ? (
                <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
              ) : (
                <Package size={40} />
              )}
            </div>
            <div className="flex-1">
              <h2 className="text-xl font-bold text-text-main">{product.name}</h2>
              <div className="text-sm text-text-muted mb-2">{categoryName}</div>
              <div className="flex gap-2">
                <Badge variant={product.is_active ? 'success' : 'neutral'}>
                  {product.is_active ? 'Active' : 'Inactive'}
                </Badge>
                <Badge variant="info" className="text-text-primary dark:text-[#f4f4f5]">
                  {product.sku || 'No SKU'}
                </Badge>
              </div>
            </div>
            <Button variant="outline" onClick={() => onEdit({
              ...product,
              id: product.id,
              name: product.name,
              description: product.description,
              sku: product.sku,
              barcode: product.barcode,
              price: product.price,
              cost: product.cost,
              mrp: product.mrp,
              category_id: product.category_id,
              current_qty: (product as any).current_qty,
              category: categoryName !== 'No Category' ? categoryName : undefined,
              image_url: product.image_url,
            })} icon={<Edit2 size={16} />}>
              Edit
            </Button>
            {product.is_active && (
              <button
                onClick={() => setShowDeactivate(true)}
                style={{ color: 'var(--color-danger)', cursor: 'pointer', background: 'none', border: 'none', padding: '8px' }}
                aria-label="Deactivate product"
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>

          {/* Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div className="card p-4">
              <div className="text-sm text-text-muted mb-1">Sales Price</div>
              <div className="text-xl font-bold text-success">৳{product.price}</div>
            </div>
            <div className="card p-4">
              <div className="text-sm text-text-muted mb-1">Current Stock</div>
              <div className="text-xl font-bold">{displayStock}</div>
            </div>
          </div>

          {/* Stock History */}
          <section>
            <h3 className="text-lg font-medium text-text-main mb-3 flex items-center gap-2">
              <TrendingUp size={18} /> Stock History Log
            </h3>
            <div className="card p-0 overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border-light bg-background-subtle text-text-muted text-sm">
                    <th className="p-3">Date</th>
                    <th className="p-3">Change</th>
                    <th className="p-3">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {isHistoryLoading ? (
                    <tr>
                      <td colSpan={3} className="p-3 text-center text-text-muted">Loading history...</td>
                    </tr>
                  ) : stockHistoryQuery.data && stockHistoryQuery.data.length > 0 ? (
                    stockHistoryQuery.data.map((log: { id: string; created_at: string; delta: number; reason: string }) => (
                      <tr key={log.id} className="border-b border-border-light text-sm">
                        <td className="p-3">{new Date(log.created_at).toLocaleDateString()}</td>
                        <td className="p-3 font-medium">
                          <span className={log.delta > 0 ? 'text-success' : log.delta < 0 ? 'text-danger' : ''}>
                            {log.delta > 0 ? '+' : ''}{log.delta}
                          </span>
                        </td>
                        <td className="p-3 text-text-muted">{log.reason}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="p-3 text-center text-text-muted">No stock history available.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <div className="text-center text-text-muted p-8">Product not found</div>
      )}

      <ConfirmDialog
        isOpen={showDeactivate}
        title="Deactivate Product"
        message="This will hide the product from POS and reports. Existing sales history will be preserved."
        confirmLabel="Deactivate"
        variant="danger"
        onConfirm={() => deactivateMutation.mutate()}
        onCancel={() => setShowDeactivate(false)}
      />
    </Drawer>
  );
}

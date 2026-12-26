import { supabase } from "@/lib/supabase";
import type { InventoryItem } from "@/types/inventory";

function invalidInventoryRow(id: unknown, field: string): never {
  const label = typeof id === 'string' ? id : 'unknown';
  throw new Error(`Pricing inventory row ${label} is invalid: ${field}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nullableString(value: unknown, id: unknown, field: string): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'string') invalidInventoryRow(id, `${field} must be a string or null`);
  return value;
}

function nullableNumber(value: unknown, id: unknown, field: string): number | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    invalidInventoryRow(id, `${field} must be a finite number or null`);
  }
  return value;
}

function requiredNumber(value: unknown, id: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    invalidInventoryRow(id, `${field} must be a finite number`);
  }
  return value;
}

function requiredInteger(value: unknown, id: unknown, field: string): number {
  const number = requiredNumber(value, id, field);
  if (!Number.isSafeInteger(number)) invalidInventoryRow(id, `${field} must be a safe integer`);
  return number;
}

function mapInventoryV2Row(value: unknown): InventoryItem {
  if (!isRecord(value)) {
    invalidInventoryRow(undefined, 'row must be an object');
  }
  const row = value;
  if (typeof row.id !== 'string' || row.id.length === 0) {
    invalidInventoryRow(row.id, 'id must be a non-empty string');
  }
  if (typeof row.name !== 'string') invalidInventoryRow(row.id, 'name must be a string');
  const totalQty = requiredInteger(row.total_qty, row.id, 'total_qty');
  const reservedQty = requiredInteger(row.reserved_qty, row.id, 'reserved_qty');
  const availableQty = requiredInteger(row.available_qty, row.id, 'available_qty');
  const minQty = requiredInteger(row.min_qty, row.id, 'min_qty');
  requiredInteger(row.total_count, row.id, 'total_count');
  if (!['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'].includes(String(row.reorder_status))) {
    invalidInventoryRow(row.id, 'reorder_status is not a recognized v2 status');
  }
  // The inventory page's established stock semantics are physical stock:
  // current_qty maps stock_levels.qty. Reservations affect available_qty,
  // but must not change this page's displayed status or low-stock KPI.
  const reorderStatus =
    totalQty <= 0 ? 'OUT' : totalQty <= minQty ? 'LOW' : 'OK';

  return {
    id: row.id,
    name: row.name,
    sku: nullableString(row.sku, row.id, 'sku'),
    barcode: nullableString(row.barcode, row.id, 'barcode'),
    current_qty: totalQty,
    available_qty: availableQty,
    reserved_qty: reservedQty,
    reorder_status: reorderStatus,
    last_updated: nullableString(row.last_updated, row.id, 'last_updated'),
    price: nullableNumber(row.price, row.id, 'price'),
    cost: nullableNumber(row.cost, row.id, 'cost'),
    mrp: nullableNumber(row.mrp, row.id, 'mrp'),
    margin_pct: nullableNumber(row.margin_pct, row.id, 'margin_pct'),
    total_value: nullableNumber(row.total_value, row.id, 'total_value'),
    category_id: nullableString(row.category_id, row.id, 'category_id'),
    category_name: nullableString(row.category_name, row.id, 'category_name'),
    image_url: nullableString(row.image_url, row.id, 'image_url'),
    min_qty: minQty,
    is_active: true,
  };
}

export const inventory = {
  hasAny: async (storeId: string): Promise<boolean> => {
    const { data, error } = await supabase.rpc('get_inventory_list_v2', {
      p_store_id: storeId,
      p_limit: 1,
      p_offset: 0,
    });
    if (error) throw error;
    return (data?.length ?? 0) > 0;
  },
  list: async (storeId: string) => {
    const { data, error } = await supabase.rpc('get_inventory_list', { p_store_id: storeId });
    if (error) throw error;
    return data;
  },
  /** Loads all active inventory rows from one server-side, snapshot-consistent RPC result. */
  listForPricing: async (storeId: string) => {
    const { data, error } = await supabase.rpc('get_pricing_inventory_snapshot', {
      p_store_id: storeId,
    });
    if (error) throw error;
    if (!Array.isArray(data)) {
      throw new Error('Pricing inventory coverage incomplete: snapshot response is not an array');
    }
    return (data as unknown[]).map(mapInventoryV2Row);
  },
  /** Read-only, tenant-scoped lookup of the existing inactive WL-261221 drafts. */
  listWishlist: async (tenantId: string, storeId: string): Promise<InventoryItem[]> => {
    const { data, count, error } = await supabase
      .from('items')
      .select('id,name,sku,barcode,brand,category_id,image_url,price,cost,mrp,is_active', { count: 'exact' })
      .eq('tenant_id', tenantId)
      .eq('is_active', false)
      .like('sku', 'WL-261221-%')
      .order('sku', { ascending: true })
      .range(0, 999);
    if (error) throw error;
    if (!data || count === null || data.length !== count) {
      throw new Error('Wishlist inventory coverage incomplete');
    }
    if (data.length === 0) return [];

    // No stock_levels row means no on-hand stock. Never create one for a draft.
    const { data: levels, error: stockError } = await supabase
      .from('stock_levels')
      .select('item_id,qty,reserved')
      .eq('store_id', storeId)
      .in('item_id', data.map((row) => row.id));
    if (stockError) throw stockError;
    if (!levels) throw new Error('Wishlist stock coverage incomplete');
    const stockByItem = new Map(levels.map((level) => [level.item_id, level]));

    return data.map((row) => {
      if (!row.sku?.startsWith('WL-261221-') || row.is_active !== false) {
        throw new Error('Wishlist lookup returned an active or mismatched item');
      }
      const stock = stockByItem.get(row.id);
      const qty = stock?.qty ?? 0;
      const reserved = stock?.reserved ?? 0;
      return {
        id: row.id,
        name: row.name,
        sku: row.sku,
        barcode: row.barcode ?? undefined,
        brand: row.brand ?? undefined,
        category_id: row.category_id ?? undefined,
        image_url: row.image_url ?? undefined,
        price: row.price ?? undefined,
        cost: row.cost ?? undefined,
        mrp: row.mrp ?? undefined,
        current_qty: qty,
        reserved_qty: reserved,
        available_qty: Math.max(0, qty - reserved),
        reorder_status: qty <= 0 ? 'OUT' : 'OK',
        is_active: false,
      };
    });
  },
  /** Edit one existing inactive wishlist draft without changing its SKU or activation state. */
  updateWishlistDraft: async (
    tenantId: string,
    itemId: string,
    updates: {
      name: string;
      barcode: string | null;
      category_id: string | null;
      image_url: string | null;
      price: number | null;
      cost: number | null;
      mrp: number | null;
    },
  ) => {
    if (!tenantId || !itemId) throw new Error('Wishlist tenant and item are required');
    const name = updates.name.trim();
    if (!name) throw new Error('Product name is required');
    for (const value of [updates.price, updates.cost, updates.mrp]) {
      if (value !== null && (!Number.isFinite(value) || value < 0)) {
        throw new Error('Wishlist prices must be finite non-negative numbers or empty');
      }
    }

    const { data, error } = await supabase
      .from('items')
      .update({
        ...updates,
        name,
        barcode: updates.barcode?.trim() || null,
        image_url: updates.image_url?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', itemId)
      .eq('tenant_id', tenantId)
      .eq('is_active', false)
      .like('sku', 'WL-261221-%')
      .select('id,sku,is_active')
      .single();
    if (error) throw error;
    if (data?.id !== itemId || data.is_active !== false) {
      throw new Error('Wishlist draft update could not be verified');
    }
    return data;
  },

  /** Explicit admin UI action: publish one existing inactive draft; quantity is not touched. */
  activateWishlistDraft: async (tenantId: string, itemId: string) => {
    if (!tenantId || !itemId) throw new Error('Wishlist tenant and item are required');
    const { data, error } = await supabase
      .from('items')
      .update({ is_active: true, updated_at: new Date().toISOString() })
      .eq('id', itemId)
      .eq('tenant_id', tenantId)
      .eq('is_active', false)
      .like('sku', 'WL-261221-%')
      .select('id,sku,is_active')
      .single();
    if (error) throw error;
    if (data?.id !== itemId || data.is_active !== true) {
      throw new Error('Wishlist activation could not be verified');
    }
    return data;
  },

  create: async (
    tenantId: string,
    product: {
      name: string;
      sku?: string;
      barcode?: string;
      price: number;
      cost?: number;
      mrp?: number;
      category_id?: string;
      image_url?: string;
      short_code?: string;
      brand?: string;
      group_tag?: string;
    }
  ) => {
    const { data, error } = await supabase
      .from('items')
      .insert({ ...product, tenant_id: tenantId } as any)
      .select()
      .single();
    if (error) throw error;
    return data;
  },
  update: async (storeId: string, itemId: string, delta: number, reason: string, notes?: string) => {
    const { data, error } = await supabase.rpc('adjust_stock', {
      p_store_id: storeId,
      p_item_id: itemId,
      p_delta: delta,
      p_reason: reason,
      p_notes: notes,
    });
    if (error) throw error;
    return data;
  },
  set: async (storeId: string, itemId: string, newQty: number, reason: string, notes?: string) => {
    const { data, error } = await supabase.rpc('set_stock', {
      p_store_id: storeId,
      p_item_id: itemId,
      p_new_qty: newQty,
      p_reason: reason,
      p_notes: notes
    });
    if (error) throw error;
    return data;
  },
  /** Updates supported item fields and rejects payloads with no database fields. */
  updateProduct: async (storeId: string, itemId: string, updates: {
    name?: string;
    price?: number;
    cost?: number;
    mrp?: number;
    sku?: string;
    barcode?: string;
    category_id?: string | null;
    image_url?: string;
  }) => {
    const { name, price, cost, mrp, sku, barcode, category_id, image_url } = updates;
    const databaseUpdates = {
      ...(name !== undefined && { name }),
      ...(price !== undefined && { price }),
      ...(cost !== undefined && { cost }),
      ...(mrp !== undefined && { mrp }),
      ...(sku !== undefined && { sku }),
      ...(barcode !== undefined && { barcode }),
      ...(category_id !== undefined && { category_id }),
      ...(image_url !== undefined && { image_url }),
    };

    if (Object.keys(databaseUpdates).length === 0) {
      throw new Error('No supported product fields provided');
    }

    const { data, error } = await supabase
      .from('items')
      .update({
        ...databaseUpdates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', itemId)
      .select();
    if (error) {
      console.error('[updateProduct] Update error:', error);
      throw error;
    }

    console.log('[updateProduct] Update result:', data);
    return data?.[0] ?? null;
  },
  /** Update stock quantity directly (for inline editing) */
  updateStock: async (storeId: string, itemId: string, newQty: number) => {
    const { data, error } = await supabase.rpc('set_stock', {
      p_store_id: storeId,
      p_item_id: itemId,
      p_new_qty: newQty,
      p_reason: 'correction',
    });
    if (error) throw error;
    return data;
  },
  history: async (storeId: string, itemId?: string) => {
    const { data, error } = await supabase.rpc('get_stock_history_simple', {
      p_store_id: storeId,
      p_item_id: itemId
    });
    if (error) throw error;
    return data;
  },
  getSummary: async (storeId: string) => {
    const { data, error } = await supabase.rpc('get_inventory_summary', { p_store_id: storeId });
    if (error) throw error;
    return data;
  },

  // Inventory Analytics RPCs
  getStockValuation: async (storeId: string, limit = 100) => {
    const { data, error } = await supabase.rpc('get_stock_valuation', { p_store_id: storeId, p_limit: limit });
    if (error) throw error;
    return data;
  },
  getTopSellingItems: async (storeId: string, days = 30, limit = 20) => {
    const { data, error } = await supabase.rpc('get_top_selling_items', { p_store_id: storeId, p_days: days, p_limit: limit });
    if (error) throw error;
    return data;
  },
  getSlowMovingItems: async (storeId: string, days = 30, limit = 50) => {
    const { data, error } = await supabase.rpc('get_slow_moving_items', { p_store_id: storeId, p_days: days, p_limit: limit });
    if (error) throw error;
    return data;
  },
  getDailyMovementTrend: async (storeId: string, days = 14) => {
    const { data, error } = await supabase.rpc('get_daily_movement_trend', { p_store_id: storeId, p_days: days });
    if (error) throw error;
    return data;
  },
  deleteProduct: async (storeId: string, itemId: string) => {
    const { data, error } = await supabase
      .from('items')
      .update({ is_active: false } as any)
      .eq('id', itemId);
    if (error) throw error;
    return data;
  },
  setMinQty: async (storeId: string, itemId: string, minQty: number) => {
    const { data, error } = await supabase
      .from('stock_alert_thresholds')
      .upsert({ store_id: storeId, item_id: itemId, min_qty: minQty }, { onConflict: 'store_id,item_id' })
      .select()
      .single();
    if (error) throw error;
    return data;
  },
  getPriceHistory: async (storeId: string, itemId: string, limit = 5) => {
    const { data, error } = await supabase.rpc('get_price_history' as any, {
      p_store_id: storeId,
      p_item_id: itemId,
      p_limit: limit
    });
    if (error) throw error;
    return data;
  },
};

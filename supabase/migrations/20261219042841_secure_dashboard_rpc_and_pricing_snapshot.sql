-- The dashboard aggregation runs as its owner to read across RLS-protected
-- tables. Validate the caller and store before performing any aggregation.
CREATE OR REPLACE FUNCTION public.get_manager_dashboard_stats(p_store_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
STABLE
AS $$
DECLARE
  v_auth_uid uuid := auth.uid();
  v_user public.users%ROWTYPE;
  v_today_sales numeric(12,2) := 0;
  v_total_orders integer := 0;
  v_active_sessions integer := 0;
  v_low_stock_count integer := 0;
  v_recent_sessions jsonb;
  v_sales_trend jsonb;
  v_today_date date := (now() AT TIME ZONE 'Asia/Dhaka')::date;
  v_start_of_day timestamptz :=
    date_trunc('day', now() AT TIME ZONE 'Asia/Dhaka') AT TIME ZONE 'Asia/Dhaka';
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_user
  FROM public.users
  WHERE auth_id = v_auth_uid;

  IF NOT FOUND OR v_user.role NOT IN ('admin', 'manager') THEN
    RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.stores s
    WHERE s.id = p_store_id
      AND s.tenant_id = v_user.tenant_id
  ) THEN
    RAISE EXCEPTION 'Access denied' USING ERRCODE = '42501';
  END IF;

  SELECT
    COALESCE(SUM(total_amount), 0),
    COUNT(id)
  INTO v_today_sales, v_total_orders
  FROM public.sales
  WHERE store_id = p_store_id
    AND status = 'completed'
    AND created_at >= v_start_of_day
    AND created_at < v_start_of_day + interval '1 day';

  SELECT COUNT(id)
  INTO v_active_sessions
  FROM public.pos_sessions
  WHERE store_id = p_store_id
    AND status = 'open';

  SELECT COUNT(s.item_id)
  INTO v_low_stock_count
  FROM (
    SELECT i.id AS item_id
    FROM public.items i
    LEFT JOIN public.stock_levels sl ON sl.item_id = i.id AND sl.store_id = p_store_id
    LEFT JOIN public.stock_alert_thresholds sat ON sat.item_id = i.id AND sat.store_id = p_store_id
    WHERE i.is_active = true
      AND COALESCE(sl.qty, 0) <= COALESCE(sat.min_qty, 5)
  ) s;

  SELECT jsonb_agg(row_to_json(rs))
  INTO v_recent_sessions
  FROM (
    SELECT
      ps.id,
      ps.session_number,
      ps.status,
      ps.opened_at,
      ps.total_sales,
      u.name AS cashier_name
    FROM public.pos_sessions ps
    LEFT JOIN public.users u ON u.id = ps.cashier_id
    WHERE ps.store_id = p_store_id
    ORDER BY ps.opened_at DESC
    LIMIT 10
  ) rs;

  SELECT jsonb_agg(
    jsonb_build_object(
      'date', d.sale_date,
      'sales', COALESCE(s.daily_sales, 0)
    )
    ORDER BY d.sale_date
  )
  INTO v_sales_trend
  FROM (
    SELECT v_today_date - 6 + day_offset AS sale_date
    FROM generate_series(0, 6) AS day_offsets(day_offset)
  ) d
  LEFT JOIN (
    SELECT
      (created_at AT TIME ZONE 'Asia/Dhaka')::date AS sale_date,
      SUM(total_amount) AS daily_sales
    FROM public.sales
    WHERE store_id = p_store_id
      AND status = 'completed'
      AND created_at >= ((v_today_date - 6)::timestamp AT TIME ZONE 'Asia/Dhaka')
      AND created_at < ((v_today_date + 1)::timestamp AT TIME ZONE 'Asia/Dhaka')
    GROUP BY (created_at AT TIME ZONE 'Asia/Dhaka')::date
  ) s ON s.sale_date = d.sale_date;

  RETURN jsonb_build_object(
    'today_sales', v_today_sales,
    'total_orders', v_total_orders,
    'active_sessions', v_active_sessions,
    'low_stock_count', v_low_stock_count,
    'recent_sessions', COALESCE(v_recent_sessions, '[]'::jsonb),
    'sales_trend', COALESCE(v_sales_trend, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_manager_dashboard_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_manager_dashboard_stats(uuid) TO authenticated;

-- Aggregate the active catalog inside one SQL statement. Returning the
-- complete result as one JSONB value avoids PostgREST's row cap and prevents
-- offsets from observing different catalog states between requests.
CREATE FUNCTION public.get_pricing_inventory_snapshot(p_store_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  WITH base_data AS (
    SELECT
      i.id,
      i.name,
      i.sku,
      i.barcode,
      i.category_id,
      c.name AS category_name,
      i.image_url,
      i.price,
      i.cost,
      i.mrp,
      COALESCE(sl.qty, 0)::integer AS total_qty,
      COALESCE(sl.reserved, 0)::integer AS reserved_qty,
      (COALESCE(sl.qty, 0) - COALESCE(sl.reserved, 0))::integer AS available_qty,
      CASE
        WHEN COALESCE(i.price, 0) > 0 AND COALESCE(i.cost, 0) > 0
          THEN ROUND(((i.price - i.cost) / i.price * 100), 2)
        ELSE 0
      END AS margin_pct,
      ((COALESCE(sl.qty, 0) - COALESCE(sl.reserved, 0)) * COALESCE(i.price, 0)) AS total_value,
      COALESCE(sat.min_qty, 5)::integer AS min_qty,
      i.updated_at AS last_updated
    FROM public.items i
    LEFT JOIN public.categories c ON c.id = i.category_id
    LEFT JOIN public.stock_levels sl ON sl.item_id = i.id AND sl.store_id = p_store_id
    LEFT JOIN public.stock_alert_thresholds sat ON sat.item_id = i.id AND sat.store_id = p_store_id
    WHERE i.is_active = true
      AND i.tenant_id = (
        SELECT s.tenant_id
        FROM public.stores s
        WHERE s.id = p_store_id
          AND s.tenant_id = public.get_current_user_tenant_id()
      )
  ),
  classified AS (
    SELECT
      b.*,
      CASE
        WHEN b.available_qty <= 0 THEN 'OUT_OF_STOCK'
        WHEN b.available_qty <= b.min_qty THEN 'LOW_STOCK'
        ELSE 'IN_STOCK'
      END AS reorder_status,
      count(*) OVER () AS total_count
    FROM base_data b
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'name', name,
        'sku', sku,
        'barcode', barcode,
        'category_id', category_id,
        'category_name', category_name,
        'image_url', image_url,
        'price', price,
        'cost', cost,
        'mrp', mrp,
        'total_qty', total_qty,
        'reserved_qty', reserved_qty,
        'available_qty', available_qty,
        'margin_pct', margin_pct,
        'total_value', total_value,
        'reorder_status', reorder_status,
        'min_qty', min_qty,
        'last_updated', last_updated,
        'total_count', total_count
      )
      ORDER BY name, id
    ),
    '[]'::jsonb
  )
  FROM classified;
$$;

REVOKE ALL ON FUNCTION public.get_pricing_inventory_snapshot(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_pricing_inventory_snapshot(uuid) TO authenticated;

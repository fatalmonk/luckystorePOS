-- Contract regression for the manager dashboard RPC.
-- Seeds sales immediately before, at, and immediately before the next
-- Asia/Dhaka midnight. All changes are rolled back at the end.
\set ON_ERROR_STOP on
BEGIN;

INSERT INTO public.tenants (id, name)
VALUES ('a0000000-0000-4000-8000-000000000091', 'PR 676 Dashboard Test Tenant');
INSERT INTO public.stores (id, name, tenant_id, metadata)
VALUES (
  'a0000000-0000-4000-8000-000000000092',
  'PR 676 Dashboard Test Store',
  'a0000000-0000-4000-8000-000000000091',
  '{"is_public_storefront": false}'::jsonb
);

INSERT INTO public.sales (store_id, cashier_id, sale_number, total_amount, status, created_at)
SELECT
  'a0000000-0000-4000-8000-000000000092'::uuid,
  cashier.id,
  test.sale_number,
  test.total_amount,
  'completed',
  test.created_at
FROM (
  SELECT
    'pr676-before-start' AS sale_number,
    11::numeric AS total_amount,
    ((now() AT TIME ZONE 'Asia/Dhaka')::date::timestamp
      AT TIME ZONE 'Asia/Dhaka') - interval '1 microsecond' AS created_at
  UNION ALL
  SELECT
    'pr676-at-start',
    20,
    (now() AT TIME ZONE 'Asia/Dhaka')::date::timestamp
      AT TIME ZONE 'Asia/Dhaka'
  UNION ALL
  SELECT
    'pr676-before-end',
    30,
    ((now() AT TIME ZONE 'Asia/Dhaka')::date + 1)::timestamp
      AT TIME ZONE 'Asia/Dhaka' - interval '1 microsecond'
  UNION ALL
  SELECT
    'pr676-at-end',
    40,
    ((now() AT TIME ZONE 'Asia/Dhaka')::date + 1)::timestamp
      AT TIME ZONE 'Asia/Dhaka'
) AS test
CROSS JOIN LATERAL (
  SELECT id FROM public.users ORDER BY id LIMIT 1
) AS cashier;

DO $$
DECLARE
  v_response jsonb;
  v_trend jsonb;
  v_today date := (now() AT TIME ZONE 'Asia/Dhaka')::date;
  v_index integer;
  v_expected_keys text[] := ARRAY[
    'active_sessions',
    'low_stock_count',
    'recent_sessions',
    'sales_trend',
    'today_sales',
    'total_orders'
  ];
  v_actual_keys text[];
BEGIN
  v_response := public.get_manager_dashboard_stats(
    'a0000000-0000-4000-8000-000000000092'::uuid
  );

  SELECT array_agg(key ORDER BY key)
  INTO v_actual_keys
  FROM jsonb_object_keys(v_response) AS keys(key);
  IF v_actual_keys IS DISTINCT FROM v_expected_keys THEN
    RAISE EXCEPTION 'FAIL: dashboard response keys %, expected %',
      v_actual_keys, v_expected_keys;
  END IF;

  IF (v_response ->> 'today_sales')::numeric <> 50
     OR (v_response ->> 'total_orders')::integer <> 2 THEN
    RAISE EXCEPTION 'FAIL: Dhaka day boundary totals sales %, orders %; expected 50 and 2',
      v_response ->> 'today_sales', v_response ->> 'total_orders';
  END IF;

  v_trend := v_response -> 'sales_trend';
  IF jsonb_typeof(v_trend) IS DISTINCT FROM 'array'
     OR jsonb_array_length(v_trend) <> 7 THEN
    RAISE EXCEPTION 'FAIL: sales_trend must contain exactly seven points: %', v_trend;
  END IF;

  FOR v_index IN 0..6 LOOP
    IF (v_trend -> v_index ->> 'date')::date <> v_today - 6 + v_index THEN
      RAISE EXCEPTION 'FAIL: trend point % date %, expected %',
        v_index, v_trend -> v_index ->> 'date', v_today - 6 + v_index;
    END IF;
    IF jsonb_typeof(v_trend -> v_index -> 'sales') IS DISTINCT FROM 'number' THEN
      RAISE EXCEPTION 'FAIL: trend point % sales must be numeric', v_index;
    END IF;
  END LOOP;

  IF (v_trend -> 6 ->> 'sales')::numeric <> 50
     OR (v_trend -> 5 ->> 'sales')::numeric <> 11 THEN
    RAISE EXCEPTION 'FAIL: trend boundary buckets yesterday %, today %; expected 11 and 50',
      v_trend -> 5 ->> 'sales', v_trend -> 6 ->> 'sales';
  END IF;
END;
$$;

ROLLBACK;

-- Test project/local DB only. Ensures the pricing snapshot returns the full
-- active catalog in one JSON value, beyond the configured 1,000-row API cap.
-- Rolls back all fixtures.
\set ON_ERROR_STOP on

BEGIN;
DO $$
DECLARE
  tenant_id uuid := gen_random_uuid();
  store_id uuid := gen_random_uuid();
  v_rows jsonb;
BEGIN
  INSERT INTO public.tenants (id, name)
  VALUES (tenant_id, 'Pricing Snapshot Test Tenant');
  INSERT INTO public.stores (id, name, tenant_id, metadata)
  VALUES (store_id, 'Pricing Snapshot Test Store', tenant_id, '{}'::jsonb);
  INSERT INTO public.items (id, tenant_id, name, price, cost, is_active)
  SELECT
    gen_random_uuid(),
    tenant_id,
    'Pricing snapshot item ' || n,
    100,
    60,
    true
  FROM generate_series(1, 1001) AS n;

  SELECT public.get_pricing_inventory_snapshot(store_id) INTO v_rows;
  IF jsonb_array_length(v_rows) <> 1001 THEN
    RAISE EXCEPTION
      'FAIL: expected all 1001 active items in one snapshot, received %',
      jsonb_array_length(v_rows);
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(v_rows) AS row_value
    WHERE (row_value->>'total_count')::integer <> 1001
  ) THEN
    RAISE EXCEPTION 'FAIL: pricing snapshot reports inconsistent total_count';
  END IF;
END;
$$;
ROLLBACK;

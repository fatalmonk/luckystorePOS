-- Test project/local DB only. Verifies the SECURITY DEFINER RPC rejects users
-- outside its manager/admin policy and stores outside the caller's tenant.
-- Rolls back all fixtures.
\set ON_ERROR_STOP on

BEGIN;
DO $$
BEGIN
  INSERT INTO public.tenants (id, name)
  VALUES
    ('a0000000-0000-4000-8000-000000000101', 'Dashboard RPC Tenant A'),
    ('a0000000-0000-4000-8000-000000000102', 'Dashboard RPC Tenant B');
  INSERT INTO public.stores (id, name, tenant_id, metadata)
  VALUES
    ('a0000000-0000-4000-8000-000000000103', 'Dashboard RPC Store A', 'a0000000-0000-4000-8000-000000000101', '{}'::jsonb),
    ('a0000000-0000-4000-8000-000000000104', 'Dashboard RPC Store A2', 'a0000000-0000-4000-8000-000000000101', '{}'::jsonb),
    ('a0000000-0000-4000-8000-000000000105', 'Dashboard RPC Store B', 'a0000000-0000-4000-8000-000000000102', '{}'::jsonb);
  INSERT INTO public.items (id, tenant_id, name, price, cost, is_active)
  VALUES (
    'a0000000-0000-4000-8000-000000000108',
    'a0000000-0000-4000-8000-000000000101',
    'Dashboard RPC tenant item',
    100,
    60,
    true
  );
  INSERT INTO auth.users (id, email)
  VALUES
    ('a0000000-0000-4000-8000-000000000106', 'manager@dashboard-rpc.invalid'),
    ('a0000000-0000-4000-8000-000000000107', 'cashier@dashboard-rpc.invalid');
  INSERT INTO public.users (id, auth_id, email, role, tenant_id, store_id)
  VALUES
    ('a0000000-0000-4000-8000-000000000106', 'a0000000-0000-4000-8000-000000000106', 'manager@dashboard-rpc.invalid', 'manager', 'a0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000103'),
    ('a0000000-0000-4000-8000-000000000107', 'a0000000-0000-4000-8000-000000000107', 'cashier@dashboard-rpc.invalid', 'cashier', 'a0000000-0000-4000-8000-000000000101', 'a0000000-0000-4000-8000-000000000103');
END;
$$;

SELECT set_config(
  'request.jwt.claims',
  '{"sub":"a0000000-0000-4000-8000-000000000106","role":"authenticated"}',
  true
);
SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_result jsonb;
  v_denied boolean;
BEGIN
  SELECT public.get_manager_dashboard_stats('a0000000-0000-4000-8000-000000000103')
  INTO v_result;
  IF jsonb_typeof(v_result) <> 'object' THEN
    RAISE EXCEPTION 'FAIL: authorized manager did not receive dashboard stats';
  END IF;

  SELECT public.get_pricing_inventory_snapshot('a0000000-0000-4000-8000-000000000103')
  INTO v_result;
  IF jsonb_array_length(v_result) <> 1 THEN
    RAISE EXCEPTION 'FAIL: manager did not receive own-tenant pricing inventory';
  END IF;

  SELECT public.get_pricing_inventory_snapshot('a0000000-0000-4000-8000-000000000105')
  INTO v_result;
  IF jsonb_array_length(v_result) <> 0 THEN
    RAISE EXCEPTION 'FAIL: manager received pricing inventory for another tenant';
  END IF;

  v_denied := false;
  BEGIN
    PERFORM public.get_manager_dashboard_stats('a0000000-0000-4000-8000-000000000105');
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'FAIL: manager accessed another tenant store';
  END IF;

  PERFORM set_config(
    'request.jwt.claims',
    '{"sub":"a0000000-0000-4000-8000-000000000107","role":"authenticated"}',
    true
  );
  v_denied := false;
  BEGIN
    PERFORM public.get_manager_dashboard_stats('a0000000-0000-4000-8000-000000000103');
  EXCEPTION WHEN insufficient_privilege THEN
    v_denied := true;
  END;
  IF NOT v_denied THEN
    RAISE EXCEPTION 'FAIL: cashier accessed manager dashboard stats';
  END IF;
END;
$$;
ROLLBACK;

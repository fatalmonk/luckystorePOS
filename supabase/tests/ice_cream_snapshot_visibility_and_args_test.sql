-- Test explicit public-store metadata and bounded snapshot argument checks.
-- Run against an isolated test DB only. All fixture writes roll back.
BEGIN;
DO $$
DECLARE
  tenant_id uuid := gen_random_uuid();
  other_tenant_id uuid := gen_random_uuid();
  category_id uuid := gen_random_uuid();
  overflow_category_id uuid := gen_random_uuid();
  other_category_id uuid := gen_random_uuid();
  public_store_id uuid := gen_random_uuid();
  private_store_id uuid := gen_random_uuid();
  missing_store_id uuid := gen_random_uuid();
  null_store_id uuid := gen_random_uuid();
  string_store_id uuid := gen_random_uuid();
  item_id uuid := gen_random_uuid();
  result jsonb;
  rejected boolean;
  store_id uuid;
BEGIN
  INSERT INTO public.tenants (id, name) VALUES
    (tenant_id, 'Ice Cream RPC test tenant ' || tenant_id),
    (other_tenant_id, 'Ice Cream RPC other tenant ' || other_tenant_id);

  INSERT INTO public.stores (id, tenant_id, name, code, metadata) VALUES
    (public_store_id, tenant_id, 'Ice Cream explicit public ' || public_store_id,
      'icp-' || public_store_id, '{"is_public_storefront":true}'::jsonb),
    (private_store_id, tenant_id, 'Ice Cream explicit private ' || private_store_id,
      'icr-' || private_store_id, '{"is_public_storefront":false}'::jsonb),
    (missing_store_id, tenant_id, 'Ice Cream missing visibility ' || missing_store_id,
      'icm-' || missing_store_id, '{}'::jsonb),
    (null_store_id, tenant_id, 'Ice Cream null visibility ' || null_store_id,
      'icn-' || null_store_id, '{"is_public_storefront":null}'::jsonb),
    (string_store_id, tenant_id, 'Ice Cream string visibility ' || string_store_id,
      'ics-' || string_store_id, '{"is_public_storefront":"true"}'::jsonb);

  INSERT INTO public.categories (id, category, name, tenant_id, active) VALUES
    (category_id, 'Ice Cream RPC test category ' || category_id,
      'Ice Cream RPC test category ' || category_id, tenant_id, true),
    (overflow_category_id, 'Ice Cream RPC overflow category ' || overflow_category_id,
      'Ice Cream RPC overflow category ' || overflow_category_id, tenant_id, true),
    (other_category_id, 'Ice Cream RPC other category ' || other_category_id,
      'Ice Cream RPC other category ' || other_category_id, other_tenant_id, true);

  INSERT INTO public.items (id, tenant_id, category_id, name, sku, brand, price, is_active)
  VALUES (item_id, tenant_id, category_id, 'Ice Cream RPC test item ' || item_id,
    'IC-' || item_id, 'Ice Cream RPC test brand', 100, true);
  INSERT INTO public.items (tenant_id, category_id, name, sku, brand, price, is_active)
  SELECT tenant_id, category_id, 'Ice Cream RPC exact item ' || g,
    'ICE-' || tenant_id || '-' || g, 'Ice Cream RPC exact brand', 100, true
  FROM generate_series(2, 1000) g;
  INSERT INTO public.items (tenant_id, category_id, name, sku, brand, price, is_active)
  SELECT tenant_id, overflow_category_id, 'Ice Cream RPC overflow item ' || g,
    'ICO-' || tenant_id || '-' || g, 'Ice Cream RPC overflow brand', 100, true
  FROM generate_series(1, 1001) g;

  SET LOCAL ROLE anon;

  -- Omitted p_limit/p_offset retain their declared 1000/0 defaults.
  result := public.search_storefront_catalog_snapshot_v1(
    p_store_id => public_store_id,
    p_category_id => category_id
  );
  IF (result->>'total_count')::integer <> 1000
    OR jsonb_array_length(result->'items') <> 1000
    OR (result->>'has_more')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'FAIL exact-1000 store/default pagination call: %', result;
  END IF;

  result := public.get_storefront_category_brand_sources_v1(public_store_id, category_id);
  IF jsonb_array_length(result) <> 1000 THEN
    RAISE EXCEPTION 'FAIL exact-1000 store brand sources: %', jsonb_array_length(result);
  END IF;

  result := public.search_storefront_catalog_snapshot_v1(
    public_store_id, '', overflow_category_id, NULL, 1000, 0
  );
  IF (result->>'total_count')::integer <> 1001
    OR jsonb_array_length(result->'items') <> 1000
    OR (result->>'has_more')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL 1001-item pagination overflow boundary: %', result;
  END IF;
  rejected := false;
  BEGIN
    PERFORM public.get_storefront_category_brand_sources_v1(
      public_store_id, overflow_category_id
    );
  EXCEPTION WHEN raise_exception THEN
    rejected := SQLERRM = 'Category exceeds safe facet limit';
  END;
  IF NOT rejected THEN
    RAISE EXCEPTION 'FAIL 1001-item facet category was not rejected';
  END IF;

  FOREACH store_id IN ARRAY ARRAY[
    private_store_id, missing_store_id, null_store_id, string_store_id
  ] LOOP
    result := public.search_storefront_catalog_snapshot_v1(
      store_id, '', category_id, NULL, 1000, 0
    );
    IF (result->>'total_count')::integer <> 0
      OR jsonb_array_length(result->'items') <> 0
      OR (result->>'has_more')::boolean IS NOT FALSE THEN
      RAISE EXCEPTION 'FAIL non-public/missing visibility snapshot for store %: %',
        store_id, result;
    END IF;

    result := public.get_storefront_category_brand_sources_v1(store_id, category_id);
    IF jsonb_array_length(result) <> 0 THEN
      RAISE EXCEPTION 'FAIL non-public/missing visibility brand sources for store %: %',
        store_id, result;
    END IF;
  END LOOP;

  -- A category owned by another tenant must not expose its item through this store.
  result := public.search_storefront_catalog_snapshot_v1(
    public_store_id, '', other_category_id, NULL, 1000, 0
  );
  IF (result->>'total_count')::integer <> 0
    OR jsonb_array_length(result->'items') <> 0 THEN
    RAISE EXCEPTION 'FAIL cross-tenant category snapshot isolation: %', result;
  END IF;
  result := public.get_storefront_category_brand_sources_v1(
    public_store_id, other_category_id
  );
  IF jsonb_array_length(result) <> 0 THEN
    RAISE EXCEPTION 'FAIL cross-tenant category brand-source isolation: %', result;
  END IF;

  rejected := false;
  BEGIN
    PERFORM public.search_storefront_catalog_snapshot_v1(
      public_store_id, '', category_id, NULL, NULL, 0
    );
  EXCEPTION WHEN raise_exception THEN
    rejected := SQLERRM = 'Invalid bounded category snapshot request';
  END;
  IF NOT rejected THEN RAISE EXCEPTION 'FAIL NULL p_limit was not rejected'; END IF;

  rejected := false;
  BEGIN
    PERFORM public.search_storefront_catalog_snapshot_v1(
      public_store_id, '', category_id, NULL, 1000, NULL
    );
  EXCEPTION WHEN raise_exception THEN
    rejected := SQLERRM = 'Invalid bounded category snapshot request';
  END;
  IF NOT rejected THEN RAISE EXCEPTION 'FAIL NULL p_offset was not rejected'; END IF;

  rejected := false;
  BEGIN
    PERFORM public.search_storefront_catalog_snapshot_v1(
      public_store_id, '', category_id, NULL, 999, 0
    );
  EXCEPTION WHEN raise_exception THEN
    rejected := SQLERRM = 'Invalid bounded category snapshot request';
  END;
  IF NOT rejected THEN RAISE EXCEPTION 'FAIL non-1000 p_limit was not rejected'; END IF;

  rejected := false;
  BEGIN
    PERFORM public.search_storefront_catalog_snapshot_v1(
      public_store_id, '', category_id, NULL, 1000, 1
    );
  EXCEPTION WHEN raise_exception THEN
    rejected := SQLERRM = 'Invalid bounded category snapshot request';
  END;
  IF NOT rejected THEN RAISE EXCEPTION 'FAIL non-zero p_offset was not rejected'; END IF;

  RESET ROLE;
  RAISE NOTICE 'PASS explicit boolean visibility and snapshot argument validation';
END
$$;
ROLLBACK;

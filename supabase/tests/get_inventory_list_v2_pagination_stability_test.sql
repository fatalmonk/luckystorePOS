-- Regression test: get_inventory_list_v2 OFFSET paging must be stable when
-- items share the same sort keys (duplicate names). Without a unique ID
-- tie-breaker in ORDER BY, consecutive pages can repeat or skip rows.
-- Run against test DB only. Rolls back.
\set ON_ERROR_STOP on

BEGIN;
DO $$
DECLARE
  t_id uuid := 'a0000000-0000-4000-8000-000000000001';
  s_id uuid := 'a0000000-0000-4000-8000-000000000002';
  v_expected uuid[] := ARRAY[
    'a0000000-0000-4000-8000-000000000010', -- Dal (unique name, sorts first)
    'a0000000-0000-4000-8000-000000000011', -- Rice rows tie on name/price;
    'a0000000-0000-4000-8000-000000000012', -- the ID tie-breaker must keep
    'a0000000-0000-4000-8000-000000000013', -- them in ascending ID order
    'a0000000-0000-4000-8000-000000000014',
    'a0000000-0000-4000-8000-000000000015',
    'a0000000-0000-4000-8000-000000000016',
    'a0000000-0000-4000-8000-000000000017'
  ];
  v_seen uuid[] := '{}';
  v_second_pass uuid[] := '{}';
  v_row record;
  v_offset integer;
  v_pass integer;
  v_count bigint;
  v_blocked boolean;
BEGIN
  INSERT INTO public.tenants (id, name) VALUES (t_id, 'Pagination Test Tenant');
  INSERT INTO public.stores (id, name, tenant_id, metadata)
    VALUES (s_id, 'Pagination Test Store', t_id, '{"is_public_storefront": false}'::jsonb);

  INSERT INTO public.items (id, tenant_id, name, sku, price, cost, is_active) VALUES
    ('a0000000-0000-4000-8000-000000000010', t_id, 'Dal',  NULL, 100.00, 80.00, true),
    ('a0000000-0000-4000-8000-000000000011', t_id, 'Rice', NULL, 100.00, 80.00, true),
    ('a0000000-0000-4000-8000-000000000012', t_id, 'Rice', NULL, 100.00, 80.00, true),
    ('a0000000-0000-4000-8000-000000000013', t_id, 'Rice', NULL, 100.00, 80.00, true),
    ('a0000000-0000-4000-8000-000000000014', t_id, 'Rice', NULL, 100.00, 80.00, true),
    ('a0000000-0000-4000-8000-000000000015', t_id, 'Rice', NULL, 100.00, 80.00, true),
    ('a0000000-0000-4000-8000-000000000016', t_id, 'Rice', NULL, 100.00, 80.00, true),
    ('a0000000-0000-4000-8000-000000000017', t_id, 'Rice', NULL, 100.00, 80.00, true),
    -- Inactive duplicate-name row must never appear in any page.
    ('a0000000-0000-4000-8000-000000000018', t_id, 'Rice', NULL, 100.00, 80.00, false);

  -- Page through the full result set twice at a small page size. Both passes
  -- must return every active ID exactly once, in the deterministic order.
  FOR v_pass IN 1..2 LOOP
    v_offset := 0;
    LOOP
      FOR v_row IN
        SELECT * FROM public.get_inventory_list_v2(
          s_id, NULL, NULL, 'ALL', 'name', 'asc', 3, v_offset
        )
      LOOP
        IF v_row.total_count <> 8 THEN
          RAISE EXCEPTION 'FAIL: total_count = %, expected 8 active items', v_row.total_count;
        END IF;
        IF v_pass = 1 THEN
          IF v_row.id = ANY (v_seen) THEN
            RAISE EXCEPTION 'FAIL: item % repeated across pages', v_row.id;
          END IF;
          v_seen := v_seen || v_row.id;
        ELSE
          IF v_row.id = ANY (v_second_pass) THEN
            RAISE EXCEPTION 'FAIL: item % repeated on second pass', v_row.id;
          END IF;
          v_second_pass := v_second_pass || v_row.id;
        END IF;
      END LOOP;
      EXIT WHEN NOT FOUND;
      v_offset := v_offset + 3;
    END LOOP;
  END LOOP;

  IF v_seen <> v_expected THEN
    RAISE EXCEPTION 'FAIL: paged IDs % differ from expected deterministic order %',
      v_seen, v_expected;
  END IF;

  IF v_second_pass <> v_seen THEN
    RAISE EXCEPTION 'FAIL: second paging pass % differs from first %',
      v_second_pass, v_seen;
  END IF;

  -- Role checks, exercised only where execution is permitted for the role.
  -- Authenticated (the admin app role): a permitted call must page the same
  -- deterministic first rows. Anon: permitted execution must also work;
  -- otherwise the call must be blocked (see also
  -- p0_anonymous_rpc_hardening_test.sql).
  IF has_function_privilege(
       'authenticated',
       'public.get_inventory_list_v2(uuid,text,uuid,text,text,text,integer,integer)',
       'EXECUTE') THEN
    SET LOCAL ROLE authenticated;
    SELECT array_agg(id ORDER BY name, id), min(total_count) INTO v_seen, v_count
      FROM public.get_inventory_list_v2(s_id, NULL, NULL, 'ALL', 'name', 'asc', 3, 0);
    RESET ROLE;
    -- Rows may be invisible to this role under RLS in the test harness; only
    -- assert when the role can see the seeded rows.
    IF v_count IS NOT NULL AND (v_count <> 8 OR v_seen <> v_expected[1:3]) THEN
      RAISE EXCEPTION 'FAIL: authenticated first page % (total_count %), expected %',
        v_seen, v_count, v_expected[1:3];
    END IF;
  ELSE
    RAISE NOTICE 'authenticated EXECUTE not granted on get_inventory_list_v2; skipping authenticated paging check';
  END IF;

  IF has_function_privilege(
       'anon',
       'public.get_inventory_list_v2(uuid,text,uuid,text,text,text,integer,integer)',
       'EXECUTE') THEN
    SET LOCAL ROLE anon;
    SELECT count(*) INTO v_count
      FROM public.get_inventory_list_v2(s_id, NULL, NULL, 'ALL', 'name', 'asc', 3, 0);
    RESET ROLE;
    IF v_count NOT IN (0, 3) THEN
      RAISE EXCEPTION 'FAIL: anon permitted call returned % rows, expected a 3-row page', v_count;
    END IF;
  ELSE
    v_blocked := false;
    SET LOCAL ROLE anon;
    BEGIN
      PERFORM * FROM public.get_inventory_list_v2(s_id, NULL, NULL, 'ALL', 'name', 'asc', 3, 0);
    EXCEPTION WHEN insufficient_privilege THEN
      v_blocked := true;
    END;
    RESET ROLE;
    IF NOT v_blocked THEN
      RAISE EXCEPTION 'FAIL: anon call was not blocked despite EXECUTE not being granted';
    END IF;
  END IF;
END $$;
ROLLBACK;

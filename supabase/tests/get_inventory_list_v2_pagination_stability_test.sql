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
END $$;
ROLLBACK;

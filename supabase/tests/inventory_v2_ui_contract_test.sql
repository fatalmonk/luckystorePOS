-- Contract regression: the v2 inventory RPC must expose the fields consumed
-- by the existing inventory UI.
DO $$
DECLARE
  v_result text := pg_get_function_result(
    'public.get_inventory_list_v2(uuid,text,uuid,text,text,text,integer,integer)'::regprocedure
  );
BEGIN
  IF v_result NOT LIKE '%barcode text%' THEN
    RAISE EXCEPTION 'FAIL: inventory v2 result is missing barcode: %', v_result;
  END IF;
  IF v_result NOT LIKE '%last_updated timestamp with time zone%' THEN
    RAISE EXCEPTION 'FAIL: inventory v2 result is missing last_updated: %', v_result;
  END IF;
END;
$$;

-- ============================================================================
-- NOKAM Coffee Roasters — Concurrency Test T14 (Terminal 2 / psql Session 2)
-- REQUIRES TWO SIMULTANEOUS psql SESSIONS (run while Terminal 1 is paused before COMMIT).
-- Expected: This session blocks until Terminal 1 executes COMMIT, and then
-- returns the EXACT SAME order_id with deduplicated = true (NOT Insufficient stock
-- and NOT unique_violation 23505).
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_user_a UUID;
BEGIN
  SELECT id INTO v_user_a FROM auth.users WHERE email = 'val-customer-a@nokam-test.local';
  IF v_user_a IS NULL THEN
    RAISE EXCEPTION 'PREREQUISITE MISSING [T14]: val-customer-a@nokam-test.local not found.';
  END IF;

  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
END $$;

SET LOCAL ROLE authenticated;

SELECT *
FROM public.place_order(
  jsonb_build_array(
    jsonb_build_object(
      'variant_id',
      (SELECT id FROM public.product_variants WHERE sku = 'NOK-CLAR-250G'),
      'quantity',
      2
    )
  ),
  '{
    "full_name": "Concurrency Tester",
    "phone": "+15550009999",
    "province": "CA",
    "city": "SF",
    "postal_code": "94102",
    "address": "777 Parallel Ave"
  }'::jsonb,
  'val-concurrent-key-0001',
  'Session 1 concurrency test'
);

COMMIT;

-- Post-check (back as postgres after transaction commits):
-- 1) Exactly 1 order exists for idempotency_key = 'val-concurrent-key-0001'
-- 2) Remaining stock on NOK-CLAR-250G is 0 (not negative, not 2).
SELECT
  (
    SELECT count(*)
    FROM public.orders o
    JOIN auth.users u ON u.id = o.user_id
    WHERE u.email = 'val-customer-a@nokam-test.local'
      AND o.idempotency_key = 'val-concurrent-key-0001'
  ) AS order_count_expected_1,
  (SELECT stock FROM public.product_variants WHERE sku = 'NOK-CLAR-250G') AS remaining_stock_expected_0;

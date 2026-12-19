-- ============================================================================
-- NOKAM Coffee Roasters — Concurrency Test T14 (Terminal 1 / psql Session 1)
-- REQUIRES TWO SIMULTANEOUS psql SESSIONS (cannot be run sequentially in SQL Editor).
-- Run Step 1 & Step 2 here, pause BEFORE COMMIT, run 04b in Terminal 2, then COMMIT.
-- ============================================================================

-- Step 1: Set boundary stock = 2 on Seasonal Filter Lot (250g)
UPDATE public.product_variants
SET stock = 2
WHERE sku = 'NOK-CLAR-250G';

-- Step 2: Open transaction and call place_order() with quantity = 2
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

-- PAUSE HERE IN TERMINAL 1! Do NOT run COMMIT yet.
-- Run supabase/validation/04b_concurrency_session_2.sql in Terminal 2 now,
-- verify Terminal 2 blocks on pg_advisory_xact_lock, and THEN execute:
-- COMMIT;

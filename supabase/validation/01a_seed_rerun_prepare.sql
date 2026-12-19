-- ============================================================================
-- NOKAM Coffee Roasters — Phase 2.2 Runtime Validation Script 01a
-- Scope: T02-PartA (Prepare catalog overrides before rerunning 003_seed_products.sql)
--
-- EXECUTION ORDER (STRICT):
--   1. Run this file: supabase/validation/01a_seed_rerun_prepare.sql
--   2. Re-run migration: supabase/migrations/003_seed_products.sql
--   3. IMMEDIATELY run: supabase/validation/01b_seed_rerun_verify_and_restore.sql
--      (Do NOT run 02, 03, or 04 until 01b restores the catalog!)
-- ============================================================================

DO $$
BEGIN
  UPDATE public.products
  SET image_url = 'https://cdn.nokam-dev.local/custom-no01.webp',
      is_active = false
  WHERE slug = 'nokam-no-01';

  UPDATE public.product_variants
  SET price = 25.50,
      stock = 7,
      is_active = false
  WHERE sku = 'NOK-NO01-250G';

  -- Remove one variant while parent product ('nokam-clarity-lot') already exists
  DELETE FROM public.product_variants
  WHERE sku = 'NOK-CLAR-250G';

  RAISE NOTICE 'STEP 1 COMPLETE [T02-PartA]: Temporary overrides applied. Next: rerun 003_seed_products.sql, then run 01b_seed_rerun_verify_and_restore.sql.';
END $$;

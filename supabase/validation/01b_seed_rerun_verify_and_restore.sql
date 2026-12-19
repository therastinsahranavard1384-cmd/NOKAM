-- ============================================================================
-- NOKAM Coffee Roasters — Phase 2.2 Runtime Validation Script 01b
-- Scope: T02-PartB (Verify 003_seed_products.sql rerun preserved overrides &
--        inserted missing variant, then IMMEDIATELY restore clean catalog state)
-- Prerequisite: Must run immediately after 01a_seed_rerun_prepare.sql + 003_seed_products.sql
-- ============================================================================

DO $$
DECLARE
  v_prod RECORD;
  v_var RECORD;
  v_clar_exists BOOLEAN;
BEGIN
  SELECT image_url, is_active INTO v_prod
  FROM public.products
  WHERE slug = 'nokam-no-01';

  IF v_prod.image_url <> 'https://cdn.nokam-dev.local/custom-no01.webp' OR v_prod.is_active <> false THEN
    RAISE EXCEPTION 'TEST FAILED [T02]: Seed rerun overwrote live product image_url or is_active!';
  END IF;

  SELECT price, stock, is_active INTO v_var
  FROM public.product_variants
  WHERE sku = 'NOK-NO01-250G';

  IF v_var.price <> 25.50 OR v_var.stock <> 7 OR v_var.is_active <> false THEN
    RAISE EXCEPTION 'TEST FAILED [T02]: Seed rerun overwrote live variant price/stock/is_active!';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM public.product_variants WHERE sku = 'NOK-CLAR-250G'
  ) INTO v_clar_exists;

  IF NOT v_clar_exists THEN
    RAISE EXCEPTION 'TEST FAILED [T02]: Missing variant NOK-CLAR-250G was not inserted when parent product already existed!';
  END IF;

  -- Restore clean dev catalog state before scripts 02, 03, and 04
  UPDATE public.products
  SET image_url = 'nokam_no_01_light.webp',
      is_active = true
  WHERE slug = 'nokam-no-01';

  UPDATE public.product_variants
  SET price = 22.00,
      stock = 25,
      is_active = true
  WHERE sku = 'NOK-NO01-250G';

  UPDATE public.product_variants
  SET price = 26.00,
      stock = 12,
      is_active = true
  WHERE sku = 'NOK-CLAR-250G';

  RAISE NOTICE 'PASS [T02]: Production seed rerun preserved operational data, inserted missing variant, and restored clean catalog.';
END $$;

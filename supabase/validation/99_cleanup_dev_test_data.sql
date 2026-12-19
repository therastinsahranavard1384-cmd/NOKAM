-- ============================================================================
-- NOKAM Coffee Roasters — Phase 2.2 Validation Cleanup (DEV ONLY)
-- Safe to run even after a partially failed validation sequence.
-- Strictly deletes ONLY records belonging to the explicit @nokam-test.local test
-- accounts/emails, and restores ALL modified product & variant fields.
-- NEVER run on Production!
-- ============================================================================

DO $$
DECLARE
  v_test_emails TEXT[] := ARRAY[
    'val-customer-a@nokam-test.local',
    'val-customer-a-updated@nokam-test.local',
    'val-customer-b@nokam-test.local',
    'val-admin@nokam-test.local'
  ];
  v_test_users UUID[];
BEGIN
  SELECT array_agg(id)
  INTO v_test_users
  FROM auth.users
  WHERE email = ANY (v_test_emails);

  IF v_test_users IS NOT NULL AND array_length(v_test_users, 1) > 0 THEN
    DELETE FROM public.payments WHERE user_id = ANY (v_test_users);
    DELETE FROM public.orders WHERE user_id = ANY (v_test_users);
    DELETE FROM public.cart_items WHERE user_id = ANY (v_test_users);
    DELETE FROM public.addresses WHERE user_id = ANY (v_test_users);
    DELETE FROM public.contact_messages WHERE user_id = ANY (v_test_users);

    -- Deleting from auth.users cascades cleanly to public.profiles once orders/payments are removed
    DELETE FROM auth.users WHERE id = ANY (v_test_users);
  END IF;

  -- Clean up non-user-scoped test fixtures if a previous run aborted early
  DELETE FROM public.contact_messages WHERE email = 'val-contact@nokam-test.local';
  DELETE FROM public.newsletter_subscribers WHERE lower(email) = 'val-sub@nokam-test.local';

  -- Restore ALL product fields that could be modified during T02 or T04
  UPDATE public.products
  SET image_url = 'nokam_no_01_light.webp',
      is_active = true
  WHERE slug = 'nokam-no-01';

  UPDATE public.products
  SET image_url = 'nokam_guide_pourover.webp',
      is_active = true
  WHERE slug = 'nokam-clarity-lot';

  -- Restore ALL variant fields that could be modified during T02, T10, T12, or T14
  UPDATE public.product_variants
  SET stock = 25,
      price = 22.00,
      is_active = true
  WHERE sku = 'NOK-NO01-250G';

  UPDATE public.product_variants
  SET stock = 12,
      price = 26.00,
      is_active = true
  WHERE sku = 'NOK-CLAR-250G';

  IF NOT EXISTS (SELECT 1 FROM public.product_variants WHERE sku = 'NOK-CLAR-250G') THEN
    RAISE NOTICE 'INFO [CLEANUP]: NOK-CLAR-250G is missing (e.g. partial T02 failure); rerun supabase/migrations/003_seed_products.sql to recreate it.';
  END IF;

  RAISE NOTICE 'CLEANUP COMPLETE: Dev validation records removed and product/variant catalog fields restored.';
END $$;

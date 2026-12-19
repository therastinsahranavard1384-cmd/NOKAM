-- ============================================================================
-- NOKAM Coffee Roasters — Phase 2.2 Runtime Validation Script 01
-- Scope: T01 (Schema, RLS flags, 6 products / 10 variants),
--        T03 (Auth triggers verification, metadata hardening, email sync, UUID admin bootstrap)
--
-- PREREQUISITES (Create 3 dev test users via Supabase Auth Dashboard or Auth API FIRST):
--   1. Email: val-customer-a@nokam-test.local  (Sign up with user_metadata: {"full_name":"Customer A","role":"admin"}, email confirmed)
--   2. Email: val-customer-b@nokam-test.local  (Sign up with user_metadata: {"full_name":"Customer B"}, email confirmed)
--   3. Email: val-admin@nokam-test.local       (Sign up with user_metadata: {"full_name":"NOKAM Admin"}, email confirmed)
--
-- Execution Context: Trusted DB Admin (postgres / Supabase SQL Editor)
-- NOTE: Non-destructive to catalog! For T02 (Seed rerun test), run 01a -> 003 -> 01b separately.
-- WARNING: Run ONLY on a fresh development Supabase project! Never in Production.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- T01: Verify all 10 tables exist, RLS is enabled, and initial 6 products / 10 variants exist
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_table_count INTEGER;
  v_rls_enabled_count INTEGER;
  v_product_count INTEGER;
  v_variant_count INTEGER;
BEGIN
  SELECT count(*)
  INTO v_table_count
  FROM pg_catalog.pg_tables
  WHERE schemaname = 'public'
    AND tablename IN (
      'profiles', 'products', 'product_variants', 'addresses', 'cart_items',
      'orders', 'order_items', 'payments', 'contact_messages', 'newsletter_subscribers'
    );

  IF v_table_count <> 10 THEN
    RAISE EXCEPTION 'TEST FAILED [T01]: Expected 10 public tables, found %', v_table_count;
  END IF;

  SELECT count(*)
  INTO v_rls_enabled_count
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind = 'r'
    AND c.relname IN (
      'profiles', 'products', 'product_variants', 'addresses', 'cart_items',
      'orders', 'order_items', 'payments', 'contact_messages', 'newsletter_subscribers'
    )
    AND c.relrowsecurity = true;

  IF v_rls_enabled_count <> 10 THEN
    RAISE EXCEPTION 'TEST FAILED [T01]: Expected RLS enabled on all 10 tables, found %', v_rls_enabled_count;
  END IF;

  SELECT count(*) INTO v_product_count
  FROM public.products
  WHERE slug IN (
    'nokam-no-01', 'nokam-no-02', 'nokam-no-03',
    'nokam-house-reserve', 'nokam-velvet-espresso', 'nokam-clarity-lot'
  );

  IF v_product_count <> 6 THEN
    RAISE EXCEPTION 'TEST FAILED [T01]: Expected 6 NOKAM product slugs, found %', v_product_count;
  END IF;

  SELECT count(*) INTO v_variant_count FROM public.product_variants;
  IF v_variant_count <> 10 THEN
    RAISE EXCEPTION 'TEST FAILED [T01]: Expected 10 product variants, found %', v_variant_count;
  END IF;

  RAISE NOTICE 'PASS [T01]: All 10 tables have RLS enabled; 6 products and 10 variants verified.';
END $$;

-- ----------------------------------------------------------------------------
-- T03: Verify Auth triggers on auth.users, role metadata rejection,
--      auth.users -> profiles email synchronization, and UUID-based admin bootstrap.
--
-- Note on NULL-email signup testing:
--   Because auth.users is managed internally by Supabase Auth (GoTrue), this script
--   does NOT insert directly into auth.users (avoiding brittle assumptions about internal
--   GoTrue columns). Instead:
--   1) It verifies on_auth_user_created & on_auth_user_email_updated triggers are enabled.
--   2) It verifies User A (signed up with raw_user_meta_data.role = 'admin') received 'customer'.
--   3) It tests email sync by updating auth.users.email on the existing User A record
--      (and also supports testing via Supabase Auth Admin API updateUserById).
--   4) To test NULL-email rejection at runtime without direct auth.users inserts, enable
--      Anonymous or Phone-only sign-in temporarily in Dev Auth settings and verify signup
--      fails with 'Email address is required for NOKAM customer registration' (P0001).
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_user_a UUID;
  v_user_b UUID;
  v_admin  UUID;
  v_trigger_count INTEGER;
  v_role_a TEXT;
  v_email_a TEXT;
  v_role_admin TEXT;
  v_raw_meta JSONB;
BEGIN
  -- 1) Verify both Auth triggers are attached and enabled on auth.users
  SELECT count(*)
  INTO v_trigger_count
  FROM pg_catalog.pg_trigger t
  JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'auth'
    AND c.relname = 'users'
    AND t.tgname IN ('on_auth_user_created', 'on_auth_user_email_updated')
    AND t.tgenabled IN ('O', 'A');

  IF v_trigger_count <> 2 THEN
    RAISE EXCEPTION 'TEST FAILED [T03]: Expected 2 enabled auth.users triggers, found %', v_trigger_count;
  END IF;

  -- 2) Resolve test users created via Supabase Auth Dashboard / Auth API
  SELECT id, raw_user_meta_data INTO v_user_a, v_raw_meta
  FROM auth.users WHERE email = 'val-customer-a@nokam-test.local';

  SELECT id INTO v_user_b
  FROM auth.users WHERE email = 'val-customer-b@nokam-test.local';

  SELECT id INTO v_admin
  FROM auth.users WHERE email = 'val-admin@nokam-test.local';

  IF v_user_a IS NULL OR v_user_b IS NULL OR v_admin IS NULL THEN
    RAISE EXCEPTION 'PREREQUISITE MISSING [T03]: Create val-customer-a@nokam-test.local, val-customer-b@nokam-test.local, and val-admin@nokam-test.local via Supabase Auth Dashboard/API first.';
  END IF;

  -- Verify User A got 'customer' even if raw_user_meta_data included role = 'admin'
  SELECT role INTO v_role_a FROM public.profiles WHERE id = v_user_a;
  IF v_role_a IS DISTINCT FROM 'customer' THEN
    RAISE EXCEPTION 'TEST FAILED [T03]: Expected customer role for User A, got %', v_role_a;
  END IF;

  IF COALESCE(v_raw_meta ->> 'role', '') <> 'admin' THEN
    RAISE NOTICE 'INFO [T03]: To explicitly verify metadata role stripping, ensure val-customer-a@nokam-test.local was signed up with user_metadata {"role":"admin"} (current profile role is still customer).';
  END IF;

  -- 3) Verify auth.users -> profiles email synchronization trigger (standard email column only)
  UPDATE auth.users
  SET email = 'val-customer-a-updated@nokam-test.local'
  WHERE id = v_user_a;

  SELECT email INTO v_email_a FROM public.profiles WHERE id = v_user_a;
  IF v_email_a IS DISTINCT FROM 'val-customer-a-updated@nokam-test.local' THEN
    RAISE EXCEPTION 'TEST FAILED [T03]: Expected synced email in profiles, got %', v_email_a;
  END IF;

  -- Restore original test email
  UPDATE auth.users
  SET email = 'val-customer-a@nokam-test.local'
  WHERE id = v_user_a;

  SELECT email INTO v_email_a FROM public.profiles WHERE id = v_user_a;
  IF v_email_a IS DISTINCT FROM 'val-customer-a@nokam-test.local' THEN
    RAISE EXCEPTION 'TEST FAILED [T03]: Failed to restore synced email in profiles';
  END IF;

  -- 4) Secure Admin Bootstrap strictly via verified auth.users UUID
  UPDATE public.profiles p
  SET role = 'admin'
  FROM auth.users u
  WHERE p.id = u.id
    AND u.id = v_admin
    AND u.email_confirmed_at IS NOT NULL;

  SELECT role INTO v_role_admin FROM public.profiles WHERE id = v_admin;
  IF v_role_admin IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'TEST FAILED [T03]: Admin bootstrap via auth.users UUID failed (check email_confirmed_at IS NOT NULL)';
  END IF;

  RAISE NOTICE 'PASS [T03]: Auth triggers verified, role metadata ignored, email sync verified, and UUID admin bootstrap succeeded.';
END $$;

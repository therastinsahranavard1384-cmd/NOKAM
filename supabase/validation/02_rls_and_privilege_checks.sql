-- ============================================================================
-- NOKAM Coffee Roasters — Phase 2.2 Runtime Validation Script 02
-- Scope: T04 (anon), T05 (authenticated isolation, payments/contact/newsletter,
--        cart FK, cross-user order/address tampering),
--        T06 (profile role/email lock in GRANT + genuine NULL-claim trigger test),
--        T07 (admin operations), T08 (order financial/snapshot lock),
--        T09 (unauthorized payment status transitions), & Function/Sequence grants
-- Prerequisites:
--   1. Test users exist in auth.users and 01_schema_and_seed_checks.sql passed.
--   2. Catalog is in clean active state (if 01a was run, 01b must have completed).
-- Execution Context: postgres (uses SET LOCAL ROLE to simulate anon, authenticated,
--                    admin, and NULL-claim service_role trigger testing).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- T04: Anonymous (anon) access boundaries + Function/Sequence denials
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_active_products INTEGER;
  v_hidden_products INTEGER;
  v_blocked BOOLEAN;
BEGIN
  PERFORM set_config('request.jwt.claims', '{"role":"anon"}'::text, true);
  PERFORM set_config('request.jwt.claim.role', 'anon', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET LOCAL ROLE anon;

  -- Allowed: reading active products and variants
  SELECT count(*) INTO v_active_products FROM public.products;
  IF v_active_products < 6 THEN
    RAISE EXCEPTION 'TEST FAILED [T04]: anon could not read active products (found %)', v_active_products;
  END IF;

  -- Denied: reading inactive products or variants whose parent product is inactive (verified via RLS)
  RESET ROLE;
  UPDATE public.products SET is_active = false WHERE slug = 'nokam-clarity-lot';
  SET LOCAL ROLE anon;

  SELECT count(*) INTO v_hidden_products
  FROM public.products WHERE slug = 'nokam-clarity-lot';
  IF v_hidden_products <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED [T04]: anon read an inactive product!';
  END IF;

  SELECT count(*) INTO v_hidden_products
  FROM public.product_variants WHERE sku = 'NOK-CLAR-250G';
  IF v_hidden_products <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED [T04]: anon read a variant belonging to an inactive product!';
  END IF;

  RESET ROLE;
  UPDATE public.products SET is_active = true WHERE slug = 'nokam-clarity-lot';
  SET LOCAL ROLE anon;

  SELECT count(*) INTO v_active_products FROM public.product_variants;
  IF v_active_products < 10 THEN
    RAISE EXCEPTION 'TEST FAILED [T04]: anon could not read active product_variants (found %)', v_active_products;
  END IF;

  -- Denied: all private tables (anon holds no table GRANTs)
  BEGIN v_blocked := false; PERFORM 1 FROM public.profiles LIMIT 1; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon accessed profiles!'; END IF;

  BEGIN v_blocked := false; PERFORM 1 FROM public.addresses LIMIT 1; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon accessed addresses!'; END IF;

  BEGIN v_blocked := false; PERFORM 1 FROM public.cart_items LIMIT 1; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon accessed cart_items!'; END IF;

  BEGIN v_blocked := false; PERFORM 1 FROM public.orders LIMIT 1; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon accessed orders!'; END IF;

  BEGIN v_blocked := false; PERFORM 1 FROM public.order_items LIMIT 1; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon accessed order_items!'; END IF;

  BEGIN v_blocked := false; PERFORM 1 FROM public.payments LIMIT 1; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon accessed payments!'; END IF;

  BEGIN v_blocked := false; PERFORM 1 FROM public.contact_messages LIMIT 1; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon accessed contact_messages!'; END IF;

  BEGIN v_blocked := false; PERFORM 1 FROM public.newsletter_subscribers LIMIT 1; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon accessed newsletter_subscribers!'; END IF;

  -- Denied: sequence and functions
  BEGIN v_blocked := false; PERFORM nextval('public.order_number_seq'); EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon incremented order_number_seq!'; END IF;

  BEGIN v_blocked := false; PERFORM public.is_admin(); EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon executed is_admin()!'; END IF;

  BEGIN v_blocked := false; PERFORM public.current_profile_role(); EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon executed current_profile_role()!'; END IF;

  BEGIN v_blocked := false; PERFORM public.generate_order_number(); EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon executed generate_order_number()!'; END IF;

  BEGIN
    v_blocked := false;
    PERFORM * FROM public.place_order('[]'::jsonb, '{}'::jsonb, 'anon-attempt-1234', NULL);
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T04]: anon executed place_order()!'; END IF;

  RESET ROLE;
  RAISE NOTICE 'PASS [T04]: anon catalog access and strict denials on private tables/functions/sequence verified.';
END $$;

-- ----------------------------------------------------------------------------
-- T05 & T06: Authenticated Customer A & B isolation, payments/contact/newsletter,
--            cross-user order & address tampering, cart_items composite FK,
--            profile role/email lock (GRANT + genuine NULL-claim Trigger test)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_user_a UUID;
  v_user_b UUID;
  v_prod_1 UUID;
  v_var_1 UUID;
  v_var_2 UUID;
  v_addr_b UUID;
  v_order_b UUID;
  v_pay_b UUID;
  v_msg_id UUID;
  v_sub_id UUID;
  v_cnt INTEGER;
  v_row_count INTEGER;
  v_blocked BOOLEAN;
  v_err_msg TEXT;
BEGIN
  SELECT id INTO v_user_a FROM auth.users WHERE email = 'val-customer-a@nokam-test.local';
  SELECT id INTO v_user_b FROM auth.users WHERE email = 'val-customer-b@nokam-test.local';
  IF v_user_a IS NULL OR v_user_b IS NULL THEN
    RAISE EXCEPTION 'PREREQUISITE MISSING [T05]: Test users not found in auth.users.';
  END IF;

  SELECT p.id, pv.id INTO v_prod_1, v_var_1
  FROM public.products p JOIN public.product_variants pv ON pv.product_id = p.id
  WHERE p.slug = 'nokam-no-01' LIMIT 1;

  SELECT pv.id INTO v_var_2
  FROM public.products p JOIN public.product_variants pv ON pv.product_id = p.id
  WHERE p.slug = 'nokam-no-02' LIMIT 1;

  -- Seed private User B fixtures + payment/contact/newsletter fixtures as postgres
  -- so RLS filtering is proven against real non-empty tables.
  INSERT INTO public.addresses (user_id, full_name, phone, province, city, postal_code, address, is_default)
  VALUES (v_user_b, 'User B', '+15550002222', 'CA', 'LA', '90001', '200 Private Ln', true)
  RETURNING id INTO v_addr_b;

  INSERT INTO public.orders (
    user_id, order_number, idempotency_key, idempotency_request_hash,
    status, subtotal, shipping_cost, total,
    shipping_full_name, shipping_phone, shipping_province, shipping_city, shipping_postal_code, shipping_address
  )
  VALUES (
    v_user_b, 'NOK-VAL-T05B01', 'val-t05-user-b-key-01', repeat('b', 64),
    'pending_payment', 22.00, 6.00, 28.00,
    'User B', '+15550002222', 'CA', 'LA', '90001', '200 Private Ln'
  )
  RETURNING id INTO v_order_b;

  INSERT INTO public.payments (
    order_id, user_id, provider, idempotency_key, amount, status
  )
  VALUES (
    v_order_b, v_user_b, 'stripe', 'val-t05-pay-b-key-01', 28.00, 'pending'
  )
  RETURNING id INTO v_pay_b;

  INSERT INTO public.contact_messages (user_id, name, email, subject, message)
  VALUES (v_user_b, 'User B', 'val-contact@nokam-test.local', 'Validation Test', 'Validation message body over ten chars.')
  RETURNING id INTO v_msg_id;

  DELETE FROM public.newsletter_subscribers WHERE lower(email) = 'val-sub@nokam-test.local';
  INSERT INTO public.newsletter_subscribers (email, status)
  VALUES ('val-sub@nokam-test.local', 'active')
  RETURNING id INTO v_sub_id;

  -- Switch to Authenticated User A
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  SET LOCAL ROLE authenticated;

  -- 1) Own profile allowed fields update succeeds
  UPDATE public.profiles SET full_name = 'Customer A Updated' WHERE id = v_user_a;

  -- 2) Cannot read User B profile, address, or order
  SELECT count(*) INTO v_cnt FROM public.profiles WHERE id = v_user_b;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T05]: User A read User B profile!'; END IF;

  SELECT count(*) INTO v_cnt FROM public.addresses WHERE id = v_addr_b;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T05]: User A read User B address!'; END IF;

  SELECT count(*) INTO v_cnt FROM public.orders WHERE id = v_order_b;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T05]: User A read User B order!'; END IF;

  -- 3) Cross-user tampering: User A attempting to UPDATE/DELETE User B's address or order
  UPDATE public.addresses SET city = 'Hacked' WHERE id = v_addr_b;
  GET DIAGNOSTICS v_row_count = ROW_COUNT;
  IF v_row_count <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T05]: User A updated User B address!'; END IF;

  DELETE FROM public.addresses WHERE id = v_addr_b;
  GET DIAGNOSTICS v_row_count = ROW_COUNT;
  IF v_row_count <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T05]: User A deleted User B address!'; END IF;

  UPDATE public.orders SET status = 'cancelled' WHERE id = v_order_b;
  GET DIAGNOSTICS v_row_count = ROW_COUNT;
  IF v_row_count <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T05]: User A updated User B order status!'; END IF;

  BEGIN
    v_blocked := false;
    DELETE FROM public.orders WHERE id = v_order_b;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user could DELETE orders!'; END IF;

  -- 4) Cart composite FK rejects mismatched product_id / variant_id
  BEGIN
    v_blocked := false;
    INSERT INTO public.cart_items (user_id, product_id, variant_id, quantity)
    VALUES (v_user_a, v_prod_1, v_var_2, 1);
  EXCEPTION WHEN foreign_key_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: cart_items accepted mismatched product_id and variant_id!'; END IF;

  INSERT INTO public.cart_items (user_id, product_id, variant_id, quantity)
  VALUES (v_user_a, v_prod_1, v_var_1, 1)
  ON CONFLICT (user_id, variant_id) DO UPDATE SET quantity = 1;

  -- 5) payments: SELECT granted to authenticated, RLS must return 0 rows; INSERT/UPDATE/DELETE denied by GRANT
  SELECT count(*) INTO v_cnt FROM public.payments;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user saw % rows in payments!', v_cnt; END IF;

  BEGIN
    v_blocked := false;
    INSERT INTO public.payments (order_id, user_id, provider, idempotency_key, amount, status)
    VALUES (v_order_b, v_user_a, 'stripe', 'fake-pay-0001', 28.00, 'verified');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user INSERTED into payments!'; END IF;

  BEGIN
    v_blocked := false;
    UPDATE public.payments SET status = 'verified' WHERE id = v_pay_b;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user UPDATED payments!'; END IF;

  BEGIN
    v_blocked := false;
    DELETE FROM public.payments WHERE id = v_pay_b;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user DELETED payments!'; END IF;

  -- 6) contact_messages: SELECT returns 0 rows (RLS); UPDATE (status) updates 0 rows (RLS); INSERT/DELETE denied (GRANT)
  SELECT count(*) INTO v_cnt FROM public.contact_messages;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user read contact_messages!'; END IF;

  UPDATE public.contact_messages SET status = 'resolved' WHERE id = v_msg_id;
  GET DIAGNOSTICS v_row_count = ROW_COUNT;
  IF v_row_count <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user updated contact_messages!'; END IF;

  BEGIN
    v_blocked := false;
    INSERT INTO public.contact_messages (name, email, subject, message)
    VALUES ('User A', 'a@nokam-test.local', 'Direct Insert', 'Bypass edge function test body.');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user inserted directly into contact_messages!'; END IF;

  BEGIN
    v_blocked := false;
    DELETE FROM public.contact_messages WHERE id = v_msg_id;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user deleted contact_messages!'; END IF;

  -- 7) newsletter_subscribers: SELECT returns 0 rows (RLS); INSERT/UPDATE/DELETE denied (GRANT)
  SELECT count(*) INTO v_cnt FROM public.newsletter_subscribers;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user read newsletter_subscribers!'; END IF;

  BEGIN
    v_blocked := false;
    INSERT INTO public.newsletter_subscribers (email) VALUES ('bypass@nokam-test.local');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user inserted into newsletter_subscribers!'; END IF;

  BEGIN
    v_blocked := false;
    UPDATE public.newsletter_subscribers SET status = 'unsubscribed' WHERE id = v_sub_id;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user updated newsletter_subscribers!'; END IF;

  BEGIN
    v_blocked := false;
    DELETE FROM public.newsletter_subscribers WHERE id = v_sub_id;
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user deleted newsletter_subscribers!'; END IF;

  -- 8) Direct orders INSERT denied; generate_order_number() & sequence denied
  BEGIN
    v_blocked := false;
    INSERT INTO public.orders (
      user_id, order_number, status, subtotal, shipping_cost, total,
      shipping_full_name, shipping_phone, shipping_province, shipping_city, shipping_postal_code, shipping_address
    ) VALUES (v_user_a, 'NOK-FAKE-000001', 'paid', 1.00, 0.00, 1.00, 'A', '123456', 'CA', 'LA', '90001', 'Fake St');
  EXCEPTION WHEN insufficient_privilege THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: Regular user inserted directly into orders!'; END IF;

  BEGIN v_blocked := false; PERFORM public.generate_order_number(); EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: authenticated executed generate_order_number()!'; END IF;

  BEGIN v_blocked := false; PERFORM nextval('public.order_number_seq'); EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T05]: authenticated accessed order_number_seq!'; END IF;

  -- 9) Profile role & email escalation blocked at GRANT layer
  BEGIN v_blocked := false; UPDATE public.profiles SET role = 'admin' WHERE id = v_user_a; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T06]: authenticated updated profiles.role!'; END IF;

  BEGIN v_blocked := false; UPDATE public.profiles SET email = 'admin@nokam-test.local' WHERE id = v_user_a; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T06]: authenticated updated profiles.email!'; END IF;

  RESET ROLE;

  -- 10) Genuine NULL-claim Trigger test:
  --     Simulate a session holding table-level UPDATE GRANT + BYPASSRLS (service_role DB role)
  --     while auth.role() evaluates to NULL/empty (all JWT claims cleared).
  --     Because current_user = 'service_role' is NOT in ('postgres','supabase_admin') AND
  --     coalesce(auth.role(), '') IS DISTINCT FROM 'service_role', execution genuinely
  --     reaches trg_profiles_prevent_escalation and trg_orders_protect_financials!
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.role', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET LOCAL ROLE service_role;

  BEGIN
    v_blocked := false;
    UPDATE public.profiles SET role = 'admin' WHERE id = v_user_a;
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Insufficient privileges to modify profile role' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T06]: NULL-claim trigger guard did not reject profile role mutation!'; END IF;

  BEGIN
    v_blocked := false;
    UPDATE public.profiles SET email = 'null-bypass@nokam-test.local' WHERE id = v_user_a;
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Profile email cannot be modified directly' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T06]: NULL-claim trigger guard did not reject profile email mutation!'; END IF;

  BEGIN
    v_blocked := false;
    UPDATE public.orders SET total = 1.00 WHERE id = v_order_b;
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg LIKE 'Order financial totals%' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T06]: NULL-claim trigger guard did not reject order total mutation!'; END IF;

  RESET ROLE;

  -- Clean up T05/T06 fixtures
  DELETE FROM public.payments WHERE id = v_pay_b;
  DELETE FROM public.orders WHERE id = v_order_b;
  DELETE FROM public.addresses WHERE id = v_addr_b;
  DELETE FROM public.cart_items WHERE user_id = v_user_a;
  DELETE FROM public.contact_messages WHERE id = v_msg_id;
  DELETE FROM public.newsletter_subscribers WHERE id = v_sub_id;

  RAISE NOTICE 'PASS [T05 & T06]: Customer isolation, payments/contact/newsletter boundaries, cart FK, and GRANT + NULL-claim trigger guards verified.';
END $$;

-- ----------------------------------------------------------------------------
-- T07, T08 & T09: Admin operations, privacy on addresses/cart_items,
--                 order financial/snapshot immutability, and unauthorized paid/refunded blocking
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_user_a UUID;
  v_admin  UUID;
  v_addr_a UUID;
  v_order_id UUID;
  v_pay_id UUID;
  v_msg_id UUID;
  v_sub_id UUID;
  v_cnt INTEGER;
  v_blocked BOOLEAN;
  v_err_msg TEXT;
BEGIN
  SELECT id INTO v_user_a FROM auth.users WHERE email = 'val-customer-a@nokam-test.local';
  SELECT id INTO v_admin  FROM auth.users WHERE email = 'val-admin@nokam-test.local';
  IF v_user_a IS NULL OR v_admin IS NULL THEN
    RAISE EXCEPTION 'PREREQUISITE MISSING [T07]: Test users not found in auth.users.';
  END IF;

  INSERT INTO public.addresses (user_id, full_name, phone, province, city, postal_code, address, is_default)
  VALUES (v_user_a, 'User A', '+15550001111', 'CA', 'SF', '94102', '100 Market St', true)
  RETURNING id INTO v_addr_a;

  INSERT INTO public.orders (
    user_id, order_number, idempotency_key, idempotency_request_hash,
    status, subtotal, shipping_cost, total,
    shipping_full_name, shipping_phone, shipping_province, shipping_city, shipping_postal_code, shipping_address, notes
  )
  VALUES (
    v_user_a, 'NOK-VAL-T07001', 'val-t07-order-key-0001', repeat('a', 64),
    'pending_payment', 22.00, 6.00, 28.00,
    'User A', '+15550001111', 'CA', 'SF', '94102', '100 Market St', 'Leave at door'
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.payments (order_id, user_id, provider, idempotency_key, amount, status)
  VALUES (v_order_id, v_user_a, 'stripe', 'val-t07-pay-key-0001', 28.00, 'pending')
  RETURNING id INTO v_pay_id;

  INSERT INTO public.contact_messages (user_id, name, email, subject, message)
  VALUES (v_user_a, 'User A', 'val-contact@nokam-test.local', 'Admin Read Check', 'Admin validation message body.')
  RETURNING id INTO v_msg_id;

  DELETE FROM public.newsletter_subscribers WHERE lower(email) = 'val-sub@nokam-test.local';
  INSERT INTO public.newsletter_subscribers (email, status)
  VALUES ('val-sub@nokam-test.local', 'active')
  RETURNING id INTO v_sub_id;

  -- Switch to Admin JWT context
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_admin::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  SET LOCAL ROLE authenticated;

  -- 1) Admin CANNOT read other users' private addresses or cart_items
  SELECT count(*) INTO v_cnt FROM public.addresses WHERE id = v_addr_a;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T07]: Admin read User A private address!'; END IF;

  SELECT count(*) INTO v_cnt FROM public.cart_items WHERE user_id = v_user_a;
  IF v_cnt <> 0 THEN RAISE EXCEPTION 'TEST FAILED [T07]: Admin read User A cart_items!'; END IF;

  -- 2) Admin CAN read all orders, payments, contact_messages, newsletter_subscribers & profiles
  SELECT count(*) INTO v_cnt FROM public.orders WHERE id = v_order_id;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'TEST FAILED [T07]: Admin could not read User A order!'; END IF;

  SELECT count(*) INTO v_cnt FROM public.payments WHERE id = v_pay_id;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'TEST FAILED [T07]: Admin could not read payment for reconciliation!'; END IF;

  SELECT count(*) INTO v_cnt FROM public.contact_messages WHERE id = v_msg_id;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'TEST FAILED [T07]: Admin could not read contact_messages!'; END IF;

  UPDATE public.contact_messages SET status = 'reviewed' WHERE id = v_msg_id;

  SELECT count(*) INTO v_cnt FROM public.newsletter_subscribers WHERE id = v_sub_id;
  IF v_cnt <> 1 THEN RAISE EXCEPTION 'TEST FAILED [T07]: Admin could not read newsletter_subscribers!'; END IF;

  -- 3) Admin CANNOT mutate order totals or shipping snapshot (blocked at GRANT layer)
  BEGIN v_blocked := false; UPDATE public.orders SET total = 1.00 WHERE id = v_order_id; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T08]: Admin mutated orders.total!'; END IF;

  BEGIN v_blocked := false; UPDATE public.orders SET shipping_address = 'Hijacked Address' WHERE id = v_order_id; EXCEPTION WHEN insufficient_privilege THEN v_blocked := true; END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T08]: Admin mutated orders.shipping_address!'; END IF;

  -- 4) Admin CANNOT set status = 'paid' or 'refunded' or jump pending_payment -> processing
  BEGIN
    v_blocked := false;
    UPDATE public.orders SET status = 'paid' WHERE id = v_order_id;
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Payment status transitions require trusted server verification' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T09]: Admin directly set order status to paid!'; END IF;

  BEGIN
    v_blocked := false;
    UPDATE public.orders SET status = 'refunded' WHERE id = v_order_id;
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Payment status transitions require trusted server verification' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T09]: Admin directly set order status to refunded!'; END IF;

  BEGIN
    v_blocked := false;
    UPDATE public.orders SET status = 'processing' WHERE id = v_order_id;
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Unpaid or cancelled orders cannot enter fulfillment without verified payment' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T09]: Admin moved pending_payment order directly to processing!'; END IF;

  -- 5) Admin CAN cancel an unpaid order, and CANNOT then move cancelled -> processing
  UPDATE public.orders SET status = 'cancelled' WHERE id = v_order_id;

  BEGIN
    v_blocked := false;
    UPDATE public.orders SET status = 'processing' WHERE id = v_order_id;
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Unpaid or cancelled orders cannot enter fulfillment without verified payment' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T09]: Admin moved cancelled order to processing!'; END IF;

  RESET ROLE;
  DELETE FROM public.payments WHERE id = v_pay_id;
  DELETE FROM public.orders WHERE id = v_order_id;
  DELETE FROM public.addresses WHERE id = v_addr_a;
  DELETE FROM public.contact_messages WHERE id = v_msg_id;
  DELETE FROM public.newsletter_subscribers WHERE id = v_sub_id;

  RAISE NOTICE 'PASS [T07, T08 & T09]: Admin boundaries, order snapshot/financial lock, and unauthorized payment transitions verified.';
END $$;

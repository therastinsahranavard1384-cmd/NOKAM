-- ============================================================================
-- NOKAM Coffee Roasters — Phase 2.2 Runtime Validation Script 03
-- Scope: T10 (place_order valid + idempotent replay + per-user isolation),
--        T11 (idempotency different payload rejection + strict JSON validation),
--        T12 (insufficient stock full transaction rollback),
--        T13 (payments ownership/amount consistency & trusted service_role paid flow)
-- Prerequisites: 01_schema_and_seed_checks.sql passed and catalog is clean/active.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- T10, T11 & T12: Atomic Order Placement, Idempotency & Rollback Checks
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_user_a UUID;
  v_user_b UUID;
  v_var_1 UUID;
  v_var_2 UUID;
  v_stock_1_before INTEGER;
  v_stock_1_after INTEGER;
  v_stock_2_before INTEGER;
  v_stock_2_after INTEGER;
  v_shipping JSONB := jsonb_build_object(
    'full_name', 'Customer A',
    'phone', '+15551112222',
    'province', 'California',
    'city', 'San Francisco',
    'postal_code', '94102',
    'address', '123 Roastery Way'
  );
  v_res1 RECORD;
  v_res2 RECORD;
  v_res_b RECORD;
  v_blocked BOOLEAN;
  v_err_msg TEXT;
  v_cart_left INTEGER;
  v_orders_count_before INTEGER;
  v_orders_count_after INTEGER;
BEGIN
  SELECT id INTO v_user_a FROM auth.users WHERE email = 'val-customer-a@nokam-test.local';
  SELECT id INTO v_user_b FROM auth.users WHERE email = 'val-customer-b@nokam-test.local';
  IF v_user_a IS NULL OR v_user_b IS NULL THEN
    RAISE EXCEPTION 'PREREQUISITE MISSING [T10]: Test users not found in auth.users.';
  END IF;

  SELECT pv.id, pv.stock INTO v_var_1, v_stock_1_before
  FROM public.product_variants pv
  JOIN public.products p ON p.id = pv.product_id
  WHERE p.slug = 'nokam-no-01' AND pv.weight = '250g';

  SELECT pv.id, pv.stock INTO v_var_2, v_stock_2_before
  FROM public.product_variants pv
  JOIN public.products p ON p.id = pv.product_id
  WHERE p.slug = 'nokam-house-reserve' AND pv.weight = '250g';

  -- Put item 1 in User A cart to verify cart cleanup on successful order
  INSERT INTO public.cart_items (user_id, product_id, variant_id, quantity)
  SELECT v_user_a, pv.product_id, pv.id, 2
  FROM public.product_variants pv WHERE pv.id = v_var_1
  ON CONFLICT (user_id, variant_id) DO UPDATE SET quantity = 2;

  -- Switch to User A
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  SET LOCAL ROLE authenticated;

  -- [T10-a] Valid order placement
  SELECT * INTO v_res1
  FROM public.place_order(
    jsonb_build_array(jsonb_build_object('variant_id', v_var_1, 'quantity', 2)),
    v_shipping,
    'val-idem-key-0001',
    'Please roast fresh'
  );

  IF v_res1.deduplicated IS NOT FALSE OR v_res1.subtotal <> 44.00 OR v_res1.shipping_cost <> 6.00 OR v_res1.total <> 50.00 THEN
    RAISE EXCEPTION 'TEST FAILED [T10]: Unexpected place_order totals or deduplicated flag (%)', v_res1;
  END IF;

  SELECT count(*) INTO v_cart_left FROM public.cart_items WHERE user_id = v_user_a AND variant_id = v_var_1;
  IF v_cart_left <> 0 THEN
    RAISE EXCEPTION 'TEST FAILED [T10]: cart_items was not cleared after order placement!';
  END IF;

  -- [T10-b] Identical key + identical payload returns existing order with deduplicated = true
  SELECT * INTO v_res2
  FROM public.place_order(
    jsonb_build_array(jsonb_build_object('variant_id', v_var_1, 'quantity', 2)),
    v_shipping,
    'val-idem-key-0001',
    'Please roast fresh'
  );

  IF v_res2.order_id <> v_res1.order_id OR v_res2.deduplicated IS NOT TRUE THEN
    RAISE EXCEPTION 'TEST FAILED [T10]: Identical replay did not return deduplicated original order!';
  END IF;

  RESET ROLE;
  SELECT stock INTO v_stock_1_after FROM public.product_variants WHERE id = v_var_1;
  IF v_stock_1_after <> (v_stock_1_before - 2) THEN
    RAISE EXCEPTION 'TEST FAILED [T10]: Stock mismatch! Expected %, got %', (v_stock_1_before - 2), v_stock_1_after;
  END IF;

  -- [T10-c] User B using the SAME idempotency_key succeeds independently (per-user uniqueness)
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user_b::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  SET LOCAL ROLE authenticated;

  SELECT * INTO v_res_b
  FROM public.place_order(
    jsonb_build_array(jsonb_build_object('variant_id', v_var_1, 'quantity', 1)),
    v_shipping,
    'val-idem-key-0001',
    NULL
  );

  IF v_res_b.order_id = v_res1.order_id OR v_res_b.deduplicated IS NOT FALSE THEN
    RAISE EXCEPTION 'TEST FAILED [T10]: Per-user idempotency key failed for User B!';
  END IF;

  -- Switch back to User A for [T11] & [T12]
  RESET ROLE;
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  SET LOCAL ROLE authenticated;

  -- [T11-a] Reusing same idempotency_key with DIFFERENT payload must fail
  BEGIN
    v_blocked := false;
    PERFORM * FROM public.place_order(
      jsonb_build_array(jsonb_build_object('variant_id', v_var_1, 'quantity', 3)),
      v_shipping,
      'val-idem-key-0001',
      'Please roast fresh'
    );
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'idempotency_key has already been used with a different order payload' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED [T11]: Reused idempotency_key with different payload was not rejected properly!';
  END IF;

  -- [T11-b] Malformed JSON inputs must be rejected cleanly with exact messages
  BEGIN
    v_blocked := false;
    PERFORM * FROM public.place_order(
      jsonb_build_array(jsonb_build_object('variant_id', v_var_1, 'quantity', 1.5)),
      v_shipping, 'val-bad-json-0001', NULL
    );
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Quantity must be a positive whole integer' THEN v_blocked := true; END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T11]: Non-integer quantity 1.5 was not cleanly rejected!'; END IF;

  BEGIN
    v_blocked := false;
    PERFORM * FROM public.place_order(
      jsonb_build_array(jsonb_build_object('variant_id', v_var_1, 'quantity', -1)),
      v_shipping, 'val-bad-json-0002', NULL
    );
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Quantity must be a positive whole integer' THEN v_blocked := true; END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T11]: Negative quantity was not cleanly rejected!'; END IF;

  BEGIN
    v_blocked := false;
    PERFORM * FROM public.place_order(
      jsonb_build_array(jsonb_build_object('variant_id', v_var_1, 'quantity', 1)),
      v_shipping - 'address',
      'val-bad-json-0003a', NULL
    );
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'All shipping address fields must be strings' THEN v_blocked := true; END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T11]: Missing shipping address key was not cleanly rejected!'; END IF;

  BEGIN
    v_blocked := false;
    PERFORM * FROM public.place_order(
      jsonb_build_array(jsonb_build_object('variant_id', v_var_1, 'quantity', 1)),
      v_shipping || jsonb_build_object('address', repeat('x', 501)),
      'val-bad-json-0003', NULL
    );
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Shipping address fields fail required length constraints' THEN v_blocked := true; END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T11]: Oversized shipping address (>500 chars) was not cleanly rejected!'; END IF;

  BEGIN
    v_blocked := false;
    PERFORM * FROM public.place_order(
      jsonb_build_array(jsonb_build_object('variant_id', v_var_1, 'quantity', 1)),
      v_shipping, 'val-bad-json-0004', repeat('n', 501)
    );
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Order notes must not exceed 500 characters' THEN v_blocked := true; END IF;
  END;
  IF NOT v_blocked THEN RAISE EXCEPTION 'TEST FAILED [T11]: Oversized order notes (>500 chars) was not cleanly rejected!'; END IF;

  -- [T12] Multi-item order with insufficient stock on 2nd item must rollback completely
  RESET ROLE;
  SELECT count(*) INTO v_orders_count_before FROM public.orders WHERE user_id = v_user_a;
  SELECT stock INTO v_stock_1_before FROM public.product_variants WHERE id = v_var_1;

  INSERT INTO public.cart_items (user_id, product_id, variant_id, quantity)
  SELECT v_user_a, pv.product_id, pv.id, 1
  FROM public.product_variants pv WHERE pv.id = v_var_1
  ON CONFLICT (user_id, variant_id) DO UPDATE SET quantity = 1;

  SET LOCAL ROLE authenticated;
  BEGIN
    v_blocked := false;
    PERFORM * FROM public.place_order(
      jsonb_build_array(
        jsonb_build_object('variant_id', v_var_1, 'quantity', 1),
        jsonb_build_object('variant_id', v_var_2, 'quantity', 19)
      ),
      v_shipping,
      'val-stock-rollback-0001',
      NULL
    );
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg LIKE 'Insufficient stock for %' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED [T12]: Order exceeding available stock did not raise Insufficient stock!';
  END IF;

  RESET ROLE;
  SELECT count(*) INTO v_orders_count_after FROM public.orders WHERE user_id = v_user_a;
  SELECT stock INTO v_stock_1_after FROM public.product_variants WHERE id = v_var_1;
  SELECT stock INTO v_stock_2_after FROM public.product_variants WHERE id = v_var_2;
  SELECT count(*) INTO v_cart_left FROM public.cart_items WHERE user_id = v_user_a AND variant_id = v_var_1;

  IF v_orders_count_after <> v_orders_count_before
     OR v_stock_1_after <> v_stock_1_before
     OR v_stock_2_after <> v_stock_2_before
     OR v_cart_left <> 1 THEN
    RAISE EXCEPTION 'TEST FAILED [T12]: Insufficient stock did not cleanly rollback orders/stock/cart!';
  END IF;

  RAISE NOTICE 'PASS [T10, T11 & T12]: place_order(), idempotency hash check, JSON validation, and full stock rollback verified.';
END $$;

-- ----------------------------------------------------------------------------
-- T13: Payment <-> Order Ownership, Amount Consistency & Trusted Payment Flow
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_user_a UUID;
  v_user_b UUID;
  v_order_id UUID;
  v_order_total NUMERIC(10, 2);
  v_pay_id UUID;
  v_blocked BOOLEAN;
  v_err_msg TEXT;
BEGIN
  SELECT id INTO v_user_a FROM auth.users WHERE email = 'val-customer-a@nokam-test.local';
  SELECT id INTO v_user_b FROM auth.users WHERE email = 'val-customer-b@nokam-test.local';
  IF v_user_a IS NULL OR v_user_b IS NULL THEN
    RAISE EXCEPTION 'PREREQUISITE MISSING [T13]: Test users not found in auth.users.';
  END IF;

  SELECT id, total INTO v_order_id, v_order_total
  FROM public.orders
  WHERE user_id = v_user_a AND idempotency_key = 'val-idem-key-0001'
  LIMIT 1;

  IF v_order_id IS NULL THEN
    RAISE EXCEPTION 'TEST SETUP FAILED [T13]: Expected order from T10 not found.';
  END IF;

  -- Simulate service_role Edge Function context (explicitly clearing sub claim)
  PERFORM set_config('request.jwt.claims', '{"role":"service_role"}'::text, true);
  PERFORM set_config('request.jwt.claim.role', 'service_role', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET LOCAL ROLE service_role;

  -- 1) Even service_role CANNOT mark order paid without a verified matching payment record
  BEGIN
    v_blocked := false;
    UPDATE public.orders SET status = 'paid' WHERE id = v_order_id;
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Order cannot transition to paid without a verified matching payment record' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED [T13]: service_role marked order paid without a verified payment!';
  END IF;

  -- 2) Payment with wrong user_id must fail
  BEGIN
    v_blocked := false;
    INSERT INTO public.payments (order_id, user_id, provider, idempotency_key, amount, status)
    VALUES (v_order_id, v_user_b, 'stripe', 'pay-wrong-user-0001', v_order_total, 'initiated');
  EXCEPTION WHEN foreign_key_violation OR raise_exception THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED [T13]: Payment accepted mismatched user_id!';
  END IF;

  -- 3) Payment with mismatched amount must fail
  BEGIN
    v_blocked := false;
    INSERT INTO public.payments (order_id, user_id, provider, idempotency_key, amount, status)
    VALUES (v_order_id, v_user_a, 'stripe', 'pay-wrong-amt-0001', 1.00, 'initiated');
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg LIKE 'Payment amount (%) must equal order total (%)' THEN
      v_blocked := true;
    END IF;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED [T13]: Payment accepted amount <> orders.total!';
  END IF;

  -- 4) Verified payment without verified_at must fail
  BEGIN
    v_blocked := false;
    INSERT INTO public.payments (order_id, user_id, provider, idempotency_key, amount, status, verified_at)
    VALUES (v_order_id, v_user_a, 'stripe', 'pay-no-ts-0001', v_order_total, 'verified', NULL);
  EXCEPTION WHEN check_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED [T13]: Payment accepted status=verified with NULL verified_at!';
  END IF;

  -- 5) Valid verified payment + order paid transition succeeds
  INSERT INTO public.payments (
    order_id, user_id, provider, idempotency_key, gateway_session_id,
    transaction_ref_id, amount, currency, status, verified_at
  )
  VALUES (
    v_order_id, v_user_a, 'stripe', 'pay-valid-0001', 'cs_test_val_0001',
    'pi_test_val_0001', v_order_total, 'USD', 'verified', timezone('utc', now())
  )
  RETURNING id INTO v_pay_id;

  UPDATE public.orders SET status = 'paid' WHERE id = v_order_id;

  -- 6) Second verified payment for same order must fail (unique partial index)
  BEGIN
    v_blocked := false;
    INSERT INTO public.payments (
      order_id, user_id, provider, idempotency_key, gateway_session_id,
      transaction_ref_id, amount, currency, status, verified_at
    )
    VALUES (
      v_order_id, v_user_a, 'stripe', 'pay-dup-verified-0002', 'cs_test_val_0002',
      'pi_test_val_0002', v_order_total, 'USD', 'verified', timezone('utc', now())
    );
  EXCEPTION WHEN unique_violation THEN
    v_blocked := true;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED [T13]: Duplicate verified payment allowed for single order!';
  END IF;

  -- 7) Verified payment immutability & refund consistency
  BEGIN
    v_blocked := false;
    UPDATE public.payments SET status = 'failed' WHERE id = v_pay_id;
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Verified payments can only transition to refunded' THEN v_blocked := true; END IF;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED [T13]: Verified payment reverted to failed!';
  END IF;

  BEGIN
    v_blocked := false;
    UPDATE public.orders SET status = 'refunded' WHERE id = v_order_id;
  EXCEPTION WHEN raise_exception THEN
    GET STACKED DIAGNOSTICS v_err_msg = MESSAGE_TEXT;
    IF v_err_msg = 'Order cannot transition to refunded without a refunded matching payment record' THEN v_blocked := true; END IF;
  END;
  IF NOT v_blocked THEN
    RAISE EXCEPTION 'TEST FAILED [T13]: Order transitioned to refunded without a refunded payment record!';
  END IF;

  UPDATE public.payments SET status = 'refunded' WHERE id = v_pay_id;
  UPDATE public.orders SET status = 'refunded' WHERE id = v_order_id;

  RESET ROLE;
  RAISE NOTICE 'PASS [T13]: Payment ownership, amount consistency, verified_at constraint, double-payment lock, trusted paid transition, and refund consistency verified.';
END $$;

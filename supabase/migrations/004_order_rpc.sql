-- ============================================================================
-- NOKAM Coffee Roasters — Migration 004: Atomic Order Placement RPC
-- Target: Supabase (PostgreSQL 15+)
-- Phase 2.1 Security Remediation applied; do not execute until approved.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  SELECT 'NOK-'
    || pg_catalog.to_char(pg_catalog.timezone('utc', pg_catalog.now()), 'YYYY')
    || '-'
    || pg_catalog.lpad(pg_catalog.nextval('public.order_number_seq')::TEXT, 6, '0');
$$;

CREATE OR REPLACE FUNCTION public.place_order(
  p_items JSONB,
  p_shipping JSONB,
  p_idempotency_key TEXT,
  p_notes TEXT DEFAULT NULL
)
RETURNS TABLE (
  order_id UUID,
  order_number TEXT,
  status TEXT,
  subtotal NUMERIC(10, 2),
  shipping_cost NUMERIC(10, 2),
  total NUMERIC(10, 2),
  created_at TIMESTAMPTZ,
  deduplicated BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_existing RECORD;
  v_clean_key TEXT;
  v_notes TEXT;
  v_elem JSONB;
  v_raw_variant_id TEXT;
  v_raw_qty TEXT;
  v_canonical_items JSONB;
  v_canonical_payload JSONB;
  v_request_hash TEXT;
  v_lock_hash BYTEA;
  v_lock_key BIGINT;
  v_order_id UUID;
  v_order_number TEXT;
  v_subtotal NUMERIC(10, 2) := 0;
  v_shipping_cost NUMERIC(10, 2) := 0;
  v_total NUMERIC(10, 2) := 0;
  v_created_at TIMESTAMPTZ;
  v_item RECORD;
  v_locked RECORD;
  v_resolved RECORD;
  v_resolved_items JSONB := '[]'::JSONB;
  v_full_name TEXT;
  v_phone TEXT;
  v_province TEXT;
  v_city TEXT;
  v_postal_code TEXT;
  v_address TEXT;
  v_item_count INTEGER := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to place an order';
  END IF;

  -- Validate idempotency key length (8..128)
  v_clean_key := NULLIF(pg_catalog.btrim(COALESCE(p_idempotency_key, '')), '');
  IF v_clean_key IS NULL
     OR pg_catalog.char_length(v_clean_key) < 8
     OR pg_catalog.char_length(v_clean_key) > 128 THEN
    RAISE EXCEPTION 'Valid idempotency_key (8 to 128 characters) is required';
  END IF;

  -- Validate p_items JSON structure & bounds before aggregation
  IF p_items IS NULL
     OR pg_catalog.jsonb_typeof(p_items) <> 'array'
     OR pg_catalog.jsonb_array_length(p_items) < 1
     OR pg_catalog.jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'Order must contain between 1 and 50 line items';
  END IF;

  FOR v_elem IN
    SELECT value FROM pg_catalog.jsonb_array_elements(p_items)
  LOOP
    IF pg_catalog.jsonb_typeof(v_elem) <> 'object' THEN
      RAISE EXCEPTION 'Each order item must be a JSON object';
    END IF;

    IF NOT (v_elem ? 'variant_id') OR pg_catalog.jsonb_typeof(v_elem -> 'variant_id') <> 'string' THEN
      RAISE EXCEPTION 'Each order item must include a string variant_id';
    END IF;

    v_raw_variant_id := pg_catalog.btrim(v_elem ->> 'variant_id');
    IF v_raw_variant_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      RAISE EXCEPTION 'Invalid variant_id format: %', v_raw_variant_id;
    END IF;

    IF NOT (v_elem ? 'quantity') OR pg_catalog.jsonb_typeof(v_elem -> 'quantity') <> 'number' THEN
      RAISE EXCEPTION 'Each order item must include a numeric integer quantity';
    END IF;

    v_raw_qty := v_elem ->> 'quantity';
    IF v_raw_qty !~ '^[0-9]+$' OR pg_catalog.char_length(v_raw_qty) > 4 THEN
      RAISE EXCEPTION 'Quantity must be a positive whole integer';
    END IF;

    IF v_raw_qty::INTEGER < 1 OR v_raw_qty::INTEGER > 20 THEN
      RAISE EXCEPTION 'Item quantity must be between 1 and 20';
    END IF;
  END LOOP;

  -- Aggregate duplicate variant_ids deterministically and check total per-variant cap
  SELECT pg_catalog.jsonb_agg(
    pg_catalog.jsonb_build_object(
      'variant_id', agg.variant_id,
      'quantity', agg.req_qty
    )
    ORDER BY agg.variant_id
  )
  INTO v_canonical_items
  FROM (
    SELECT
      (pg_catalog.btrim(elem ->> 'variant_id'))::UUID AS variant_id,
      SUM((elem ->> 'quantity')::INTEGER)::INTEGER AS req_qty
    FROM pg_catalog.jsonb_array_elements(p_items) AS elem
    GROUP BY (pg_catalog.btrim(elem ->> 'variant_id'))::UUID
  ) AS agg;

  -- Validate p_shipping JSON object and field types/lengths
  IF p_shipping IS NULL OR pg_catalog.jsonb_typeof(p_shipping) <> 'object' THEN
    RAISE EXCEPTION 'Shipping details must be a valid JSON object';
  END IF;

  IF pg_catalog.jsonb_typeof(p_shipping -> 'full_name') IS DISTINCT FROM 'string'
     OR pg_catalog.jsonb_typeof(p_shipping -> 'phone') IS DISTINCT FROM 'string'
     OR pg_catalog.jsonb_typeof(p_shipping -> 'province') IS DISTINCT FROM 'string'
     OR pg_catalog.jsonb_typeof(p_shipping -> 'city') IS DISTINCT FROM 'string'
     OR pg_catalog.jsonb_typeof(p_shipping -> 'postal_code') IS DISTINCT FROM 'string'
     OR pg_catalog.jsonb_typeof(p_shipping -> 'address') IS DISTINCT FROM 'string' THEN
    RAISE EXCEPTION 'All shipping address fields must be strings';
  END IF;

  v_full_name := pg_catalog.btrim(p_shipping ->> 'full_name');
  v_phone := pg_catalog.btrim(p_shipping ->> 'phone');
  v_province := pg_catalog.btrim(p_shipping ->> 'province');
  v_city := pg_catalog.btrim(p_shipping ->> 'city');
  v_postal_code := pg_catalog.btrim(p_shipping ->> 'postal_code');
  v_address := pg_catalog.btrim(p_shipping ->> 'address');

  IF v_full_name IS NULL OR pg_catalog.char_length(v_full_name) < 2 OR pg_catalog.char_length(v_full_name) > 120
     OR v_phone IS NULL OR pg_catalog.char_length(v_phone) < 6 OR pg_catalog.char_length(v_phone) > 32
     OR v_province IS NULL OR pg_catalog.char_length(v_province) < 2 OR pg_catalog.char_length(v_province) > 100
     OR v_city IS NULL OR pg_catalog.char_length(v_city) < 2 OR pg_catalog.char_length(v_city) > 100
     OR v_postal_code IS NULL OR pg_catalog.char_length(v_postal_code) < 4 OR pg_catalog.char_length(v_postal_code) > 24
     OR v_address IS NULL OR pg_catalog.char_length(v_address) < 5 OR pg_catalog.char_length(v_address) > 500 THEN
    RAISE EXCEPTION 'Shipping address fields fail required length constraints';
  END IF;

  -- Validate optional order notes length
  v_notes := NULLIF(pg_catalog.btrim(COALESCE(p_notes, '')), '');
  IF v_notes IS NOT NULL AND pg_catalog.char_length(v_notes) > 500 THEN
    RAISE EXCEPTION 'Order notes must not exceed 500 characters';
  END IF;

  -- Build deterministic SHA-256 request fingerprint for idempotency payload verification
  v_canonical_payload := pg_catalog.jsonb_build_object(
    'items', v_canonical_items,
    'shipping', pg_catalog.jsonb_build_object(
      'full_name', v_full_name,
      'phone', v_phone,
      'province', v_province,
      'city', v_city,
      'postal_code', v_postal_code,
      'address', v_address
    ),
    'notes', COALESCE(v_notes, '')
  );

  v_request_hash := pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(v_canonical_payload::TEXT, 'UTF8')),
    'hex'
  );

  -- Serialize concurrent retries for the same (user_id, idempotency_key) using a 63-bit
  -- SHA-256-derived advisory lock purely for concurrency serialization.
  -- Correctness does NOT depend on the lock hash: exact (user_id, idempotency_key) lookup,
  -- orders_user_idempotency_unique constraint, and ON CONFLICT DO NOTHING still enforce truth.
  v_lock_hash := pg_catalog.sha256(
    pg_catalog.convert_to(v_user_id::TEXT || ':' || v_clean_key, 'UTF8')
  );
  v_lock_key :=
    ((pg_catalog.get_byte(v_lock_hash, 0) & 127)::BIGINT << 56)
    | (pg_catalog.get_byte(v_lock_hash, 1)::BIGINT << 48)
    | (pg_catalog.get_byte(v_lock_hash, 2)::BIGINT << 40)
    | (pg_catalog.get_byte(v_lock_hash, 3)::BIGINT << 32)
    | (pg_catalog.get_byte(v_lock_hash, 4)::BIGINT << 24)
    | (pg_catalog.get_byte(v_lock_hash, 5)::BIGINT << 16)
    | (pg_catalog.get_byte(v_lock_hash, 6)::BIGINT << 8)
    | pg_catalog.get_byte(v_lock_hash, 7)::BIGINT;

  PERFORM pg_catalog.pg_advisory_xact_lock(v_lock_key);

  -- Check if this user already placed an order with the same idempotency_key
  SELECT
    o.id,
    o.order_number,
    o.status,
    o.subtotal,
    o.shipping_cost,
    o.total,
    o.created_at,
    o.idempotency_request_hash
  INTO v_existing
  FROM public.orders o
  WHERE o.user_id = v_user_id
    AND o.idempotency_key = v_clean_key
  LIMIT 1;

  IF FOUND THEN
    IF v_existing.idempotency_request_hash IS DISTINCT FROM v_request_hash THEN
      RAISE EXCEPTION 'idempotency_key has already been used with a different order payload';
    END IF;

    RETURN QUERY
    SELECT
      v_existing.id,
      v_existing.order_number,
      v_existing.status,
      v_existing.subtotal,
      v_existing.shipping_cost,
      v_existing.total,
      v_existing.created_at,
      true;
    RETURN;
  END IF;

  -- Lock variants in ascending UUID order (deadlock-free) and resolve authoritative prices once.
  FOR v_item IN
    SELECT
      x.variant_id,
      x.quantity AS req_qty
    FROM pg_catalog.jsonb_to_recordset(v_canonical_items) AS x(
      variant_id UUID,
      quantity INTEGER
    )
    ORDER BY x.variant_id
  LOOP
    IF v_item.req_qty IS NULL OR v_item.req_qty < 1 OR v_item.req_qty > 20 THEN
      RAISE EXCEPTION 'Combined quantity for variant % must be between 1 and 20', v_item.variant_id;
    END IF;

    SELECT
      pv.id AS variant_id,
      pv.product_id,
      pv.weight,
      pv.sku,
      pv.price,
      pv.stock,
      pv.is_active AS variant_active,
      p.name AS product_name,
      p.is_active AS product_active
    INTO v_locked
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE pv.id = v_item.variant_id
    FOR UPDATE OF pv;

    IF NOT FOUND OR NOT v_locked.variant_active OR NOT v_locked.product_active THEN
      RAISE EXCEPTION 'Selected coffee variant % is unavailable', v_item.variant_id;
    END IF;

    IF v_locked.stock < v_item.req_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (%)', v_locked.product_name, v_locked.weight;
    END IF;

    v_subtotal := v_subtotal + (v_locked.price * v_item.req_qty);
    v_item_count := v_item_count + 1;

    v_resolved_items := v_resolved_items || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'variant_id', v_locked.variant_id,
        'product_id', v_locked.product_id,
        'weight', v_locked.weight,
        'sku', v_locked.sku,
        'unit_price', v_locked.price,
        'product_name', v_locked.product_name,
        'req_qty', v_item.req_qty,
        'total_price', (v_locked.price * v_item.req_qty)
      )
    );
  END LOOP;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one valid item';
  END IF;

  -- Server-authoritative shipping policy (configurable before Phase 8 gateway activation;
  -- currently $0.00 for orders >= $75.00 and $6.00 otherwise).
  v_shipping_cost := CASE WHEN v_subtotal >= 75.00 THEN 0.00 ELSE 6.00 END;
  v_total := v_subtotal + v_shipping_cost;
  v_order_number := public.generate_order_number();

  INSERT INTO public.orders (
    user_id,
    order_number,
    idempotency_key,
    idempotency_request_hash,
    status,
    subtotal,
    shipping_cost,
    total,
    shipping_full_name,
    shipping_phone,
    shipping_province,
    shipping_city,
    shipping_postal_code,
    shipping_address,
    notes
  )
  VALUES (
    v_user_id,
    v_order_number,
    v_clean_key,
    v_request_hash,
    'pending_payment',
    v_subtotal,
    v_shipping_cost,
    v_total,
    v_full_name,
    v_phone,
    v_province,
    v_city,
    v_postal_code,
    v_address,
    v_notes
  )
  ON CONFLICT ON CONSTRAINT orders_user_idempotency_unique DO NOTHING
  RETURNING id, public.orders.created_at
  INTO v_order_id, v_created_at;

  -- Defense-in-depth fallback if another transaction inserted the same key concurrently
  IF v_order_id IS NULL THEN
    SELECT
      o.id,
      o.order_number,
      o.status,
      o.subtotal,
      o.shipping_cost,
      o.total,
      o.created_at,
      o.idempotency_request_hash
    INTO v_existing
    FROM public.orders o
    WHERE o.user_id = v_user_id
      AND o.idempotency_key = v_clean_key
    LIMIT 1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Concurrent idempotency conflict resolution failed';
    END IF;

    IF v_existing.idempotency_request_hash IS DISTINCT FROM v_request_hash THEN
      RAISE EXCEPTION 'idempotency_key has already been used with a different order payload';
    END IF;

    RETURN QUERY
    SELECT
      v_existing.id,
      v_existing.order_number,
      v_existing.status,
      v_existing.subtotal,
      v_existing.shipping_cost,
      v_existing.total,
      v_existing.created_at,
      true;
    RETURN;
  END IF;

  -- Insert immutable order_items snapshots and decrement stock atomically
  -- using the exact values locked and resolved in the first pass.
  FOR v_resolved IN
    SELECT *
    FROM pg_catalog.jsonb_to_recordset(v_resolved_items) AS x(
      variant_id UUID,
      product_id UUID,
      weight TEXT,
      sku TEXT,
      unit_price NUMERIC(10, 2),
      product_name TEXT,
      req_qty INTEGER,
      total_price NUMERIC(10, 2)
    )
  LOOP
    INSERT INTO public.order_items (
      order_id,
      product_id,
      variant_id,
      product_name,
      weight,
      sku,
      unit_price,
      quantity,
      total_price
    )
    VALUES (
      v_order_id,
      v_resolved.product_id,
      v_resolved.variant_id,
      v_resolved.product_name,
      v_resolved.weight,
      v_resolved.sku,
      v_resolved.unit_price,
      v_resolved.req_qty,
      v_resolved.total_price
    );

    UPDATE public.product_variants
    SET stock = stock - v_resolved.req_qty
    WHERE id = v_resolved.variant_id;

    DELETE FROM public.cart_items
    WHERE user_id = v_user_id
      AND variant_id = v_resolved.variant_id;
  END LOOP;

  RETURN QUERY
  SELECT
    v_order_id,
    v_order_number,
    'pending_payment'::TEXT,
    v_subtotal,
    v_shipping_cost,
    v_total,
    v_created_at,
    false;
END;
$$;

REVOKE ALL ON FUNCTION public.generate_order_number() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_order_number() TO service_role;

REVOKE ALL ON FUNCTION public.place_order(JSONB, JSONB, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order(JSONB, JSONB, TEXT, TEXT) TO authenticated, service_role;

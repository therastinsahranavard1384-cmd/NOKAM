-- ============================================================================
-- NOKAM Coffee Roasters — Migration 005: Admin Audit Log & Secure Admin RPCs
-- Target: Supabase (PostgreSQL 15+)
-- Phase 5 — Step 1 (Remediated): Database migration ONLY.
-- Do NOT execute until reviewed and approved.
--
-- Dependencies:
--   - 001_initial_schema.sql (profiles, products, product_variants, orders,
--     order_items, contact_messages, newsletter_subscribers, triggers)
--   - 002_rls_policies.sql   (public.is_admin(), least-privilege grants, RLS)
--   - 004_order_rpc.sql      (public.place_order() locking convention)
--
-- Security Remediations Applied:
--   1. Revokes direct UPDATE (table-level and column-level status) on
--      public.orders from PUBLIC, anon, and authenticated, and drops the
--      orders_admin_update RLS policy so order status can only transition
--      through public.admin_transition_order_status().
--   2. Aborts cancellation atomically if ANY order_items row is unlinked
--      (variant_id IS NULL) or references a deleted/missing product_variant.
--      Never cancels an order with partial or skipped stock restoration.
--   3. Validates restored stock quantities with BIGINT arithmetic before
--      updating product_variants.stock to prevent INTEGER overflow and
--      preserve full transaction atomicity.
--   4. Returns pg_catalog.now() (native TIMESTAMPTZ) for generated_at in
--      admin_get_dashboard_stats(), avoiding naive TIMESTAMP -> TIMESTAMPTZ
--      session-timezone conversion drift.
--   5. Enforces ON DELETE RESTRICT on admin_audit_logs.actor_id to preserve
--      historical audit attribution (matching orders.user_id).
--   6. Hardens all three SECURITY DEFINER admin RPCs to
--      SET search_path = pg_catalog, pg_temp with explicit schema-qualified
--      references so no untrusted role object in public or pg_temp can shadow
--      built-ins or application objects.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Close Direct Order UPDATE Bypass (Preserves SELECT & existing triggers)
--    - Customer and admin SELECT access (GRANT SELECT + orders_select_own_or_admin)
--      remains intact.
--    - service_role retains its server-side grants for future payment webhooks.
--    - Authenticated clients (including admins) can no longer mutate
--      public.orders.status directly via PostgREST/REST API.
-- ----------------------------------------------------------------------------

REVOKE UPDATE ON TABLE public.orders FROM PUBLIC, anon, authenticated;
REVOKE UPDATE (status) ON TABLE public.orders FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "orders_admin_update" ON public.orders;

-- ----------------------------------------------------------------------------
-- 2. admin_audit_logs (Append-only audit trail for privileged admin mutations)
--    - Read-only for verified admins via RLS + least-privilege GRANT SELECT.
--    - Zero INSERT/UPDATE/DELETE/TRUNCATE grants for client roles.
--    - service_role is restricted to SELECT, INSERT (append-only).
--    - Written exclusively by SECURITY DEFINER admin RPCs below.
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
  action TEXT NOT NULL CHECK (
    char_length(btrim(action)) BETWEEN 3 AND 80
    AND action ~ '^[a-z0-9_]+(?:\.[a-z0-9_]+)+$'
  ),
  entity_type TEXT NOT NULL CHECK (
    entity_type IN ('order', 'product', 'product_variant', 'profile', 'contact_message')
  ),
  entity_id UUID,
  reason TEXT CHECK (reason IS NULL OR char_length(reason) <= 500),
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB
    CHECK (jsonb_typeof(metadata) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_entity
  ON public.admin_audit_logs(entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_actor_id
  ON public.admin_audit_logs(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_action
  ON public.admin_audit_logs(action, created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Override Supabase default schema privileges explicitly.
REVOKE ALL ON TABLE public.admin_audit_logs FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.admin_audit_logs TO authenticated;
GRANT SELECT, INSERT ON TABLE public.admin_audit_logs TO service_role;

DROP POLICY IF EXISTS "admin_audit_logs_admin_select" ON public.admin_audit_logs;
CREATE POLICY "admin_audit_logs_admin_select"
  ON public.admin_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 3. admin_get_dashboard_stats(p_low_stock_threshold)
--    Server-side aggregated metrics for the Admin Overview tab.
--    - Explicit admin authorization check inside SECURITY DEFINER.
--    - confirmed_revenue strictly excludes pending_payment, cancelled, refunded.
--    - generated_at returns native TIMESTAMPTZ via pg_catalog.now() (no
--      implicit TIMESTAMP WITHOUT TIME ZONE -> TIMESTAMPTZ shift).
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_get_dashboard_stats(
  p_low_stock_threshold INTEGER DEFAULT 5
)
RETURNS TABLE (
  total_orders BIGINT,
  pending_payment_orders BIGINT,
  paid_orders BIGINT,
  processing_orders BIGINT,
  roasted_orders BIGINT,
  shipped_orders BIGINT,
  delivered_orders BIGINT,
  cancelled_orders BIGINT,
  refunded_orders BIGINT,
  confirmed_revenue NUMERIC(12, 2),
  pending_payment_volume NUMERIC(12, 2),
  total_customers BIGINT,
  total_products BIGINT,
  active_products BIGINT,
  total_variants BIGINT,
  low_stock_variants BIGINT,
  out_of_stock_variants BIGINT,
  new_contact_messages BIGINT,
  active_newsletter_subscribers BIGINT,
  generated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_threshold INTEGER := COALESCE(p_low_stock_threshold, 5);
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: administrator privileges required'
      USING ERRCODE = '42501';
  END IF;

  IF v_threshold < 1 OR v_threshold > 100 THEN
    RAISE EXCEPTION 'low_stock_threshold must be between 1 and 100'
      USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT
    o_stats.total_orders,
    o_stats.pending_payment_orders,
    o_stats.paid_orders,
    o_stats.processing_orders,
    o_stats.roasted_orders,
    o_stats.shipped_orders,
    o_stats.delivered_orders,
    o_stats.cancelled_orders,
    o_stats.refunded_orders,
    o_stats.confirmed_revenue,
    o_stats.pending_payment_volume,
    c_stats.total_customers,
    p_stats.total_products,
    p_stats.active_products,
    v_stats.total_variants,
    v_stats.low_stock_variants,
    v_stats.out_of_stock_variants,
    m_stats.new_contact_messages,
    n_stats.active_newsletter_subscribers,
    pg_catalog.now() AS generated_at
  FROM (
    SELECT
      COUNT(*)::BIGINT AS total_orders,
      COUNT(*) FILTER (WHERE o.status = 'pending_payment')::BIGINT AS pending_payment_orders,
      COUNT(*) FILTER (WHERE o.status = 'paid')::BIGINT AS paid_orders,
      COUNT(*) FILTER (WHERE o.status = 'processing')::BIGINT AS processing_orders,
      COUNT(*) FILTER (WHERE o.status = 'roasted')::BIGINT AS roasted_orders,
      COUNT(*) FILTER (WHERE o.status = 'shipped')::BIGINT AS shipped_orders,
      COUNT(*) FILTER (WHERE o.status = 'delivered')::BIGINT AS delivered_orders,
      COUNT(*) FILTER (WHERE o.status = 'cancelled')::BIGINT AS cancelled_orders,
      COUNT(*) FILTER (WHERE o.status = 'refunded')::BIGINT AS refunded_orders,
      COALESCE(
        SUM(o.total) FILTER (
          WHERE o.status IN ('paid', 'processing', 'roasted', 'shipped', 'delivered')
        ),
        0.00
      )::NUMERIC(12, 2) AS confirmed_revenue,
      COALESCE(
        SUM(o.total) FILTER (WHERE o.status = 'pending_payment'),
        0.00
      )::NUMERIC(12, 2) AS pending_payment_volume
    FROM public.orders o
  ) AS o_stats
  CROSS JOIN (
    SELECT COUNT(*)::BIGINT AS total_customers
    FROM public.profiles pr
    WHERE pr.role = 'customer'
  ) AS c_stats
  CROSS JOIN (
    SELECT
      COUNT(*)::BIGINT AS total_products,
      COUNT(*) FILTER (WHERE p.is_active = true)::BIGINT AS active_products
    FROM public.products p
  ) AS p_stats
  CROSS JOIN (
    SELECT
      COUNT(*)::BIGINT AS total_variants,
      COUNT(*) FILTER (
        WHERE pv.is_active = true
          AND p.is_active = true
          AND pv.stock > 0
          AND pv.stock <= v_threshold
      )::BIGINT AS low_stock_variants,
      COUNT(*) FILTER (
        WHERE pv.is_active = true
          AND p.is_active = true
          AND pv.stock = 0
      )::BIGINT AS out_of_stock_variants
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
  ) AS v_stats
  CROSS JOIN (
    SELECT COUNT(*)::BIGINT AS new_contact_messages
    FROM public.contact_messages cm
    WHERE cm.status = 'new'
  ) AS m_stats
  CROSS JOIN (
    SELECT COUNT(*)::BIGINT AS active_newsletter_subscribers
    FROM public.newsletter_subscribers ns
    WHERE ns.status = 'active'
  ) AS n_stats;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. admin_transition_order_status(p_order_id, p_next_status, p_reason)
--    Strictly permits ONLY pending_payment -> cancelled in Phase 5 Step 1.
--    - Explicit admin authorization check inside SECURITY DEFINER (runs first).
--    - Does NOT allow manual payment confirmation ('paid'), 'refunded', or
--      fulfillment transitions ('processing', 'roasted', 'shipped', 'delivered').
--    - Locks the order row (FOR UPDATE) so concurrent cancellation requests
--      serialize safely: the second caller observes 'cancelled' and returns
--      deduplicated = true with restocked_units = 0 (no duplicate restoration
--      or duplicate audit record).
--    - Aborts the entire transaction (zero partial state) if ANY order_item is
--      unlinked (variant_id IS NULL) or points to a missing product_variant.
--    - Locks variants in ascending variant_id order (deadlock-free with
--      place_order() in 004_order_rpc.sql) and checks BIGINT bounds against
--      INTEGER overflow BEFORE mutating orders or product_variants.
--    - Compatible with prevent_order_financial_mutation() (SECURITY INVOKER):
--      only status changes (pending_payment -> cancelled); all financial and
--      shipping snapshot columns remain untouched; trg_orders_updated_at runs.
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_transition_order_status(
  p_order_id UUID,
  p_next_status TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS TABLE (
  order_id UUID,
  order_number TEXT,
  previous_status TEXT,
  status TEXT,
  restocked_units INTEGER,
  deduplicated BOOLEAN,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_next_status TEXT;
  v_reason TEXT;
  v_order RECORD;
  v_unlinked_items INTEGER := 0;
  v_item RECORD;
  v_current_stock INTEGER;
  v_restore_qty_bigint BIGINT;
  v_new_stock_bigint BIGINT;
  v_restocked_units_bigint BIGINT := 0;
  v_restoration_plan JSONB := '[]'::JSONB;
  v_plan RECORD;
  v_updated_at TIMESTAMPTZ;
BEGIN
  -- 1. Enforce admin authorization before reading any order state.
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: administrator privileges required'
      USING ERRCODE = '42501';
  END IF;

  IF p_order_id IS NULL THEN
    RAISE EXCEPTION 'order_id is required'
      USING ERRCODE = '22023';
  END IF;

  v_next_status := pg_catalog.lower(pg_catalog.btrim(COALESCE(p_next_status, '')));
  IF v_next_status <> 'cancelled' THEN
    RAISE EXCEPTION 'Only cancellation (pending_payment -> cancelled) is enabled before payment gateway integration'
      USING ERRCODE = '22023';
  END IF;

  v_reason := NULLIF(pg_catalog.btrim(COALESCE(p_reason, '')), '');
  IF v_reason IS NOT NULL AND (
    pg_catalog.char_length(v_reason) < 3
    OR pg_catalog.char_length(v_reason) > 500
  ) THEN
    RAISE EXCEPTION 'Cancellation reason must be between 3 and 500 characters when provided'
      USING ERRCODE = '22023';
  END IF;

  -- 2. Lock the target order row to serialize concurrent cancellation attempts.
  SELECT
    o.id,
    o.order_number,
    o.status,
    o.updated_at
  INTO v_order
  FROM public.orders AS o
  WHERE o.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id
      USING ERRCODE = 'P0002';
  END IF;

  -- 3. Idempotent return on repeated cancellation: never restore stock twice or emit duplicate logs.
  IF v_order.status = 'cancelled' THEN
    RETURN QUERY
    SELECT
      v_order.id,
      v_order.order_number,
      v_order.status,
      v_order.status,
      0,
      true,
      v_order.updated_at;
    RETURN;
  END IF;

  -- 4. Strictly reject cancelling orders outside pending_payment.
  IF v_order.status <> 'pending_payment' THEN
    RAISE EXCEPTION 'Only orders in pending_payment status can be cancelled (current status: %)', v_order.status
      USING ERRCODE = '22023';
  END IF;

  -- 5. Abort atomically if any line item is unlinked (variant_id IS NULL).
  SELECT COUNT(*)::INTEGER
  INTO v_unlinked_items
  FROM public.order_items AS oi
  WHERE oi.order_id = v_order.id
    AND oi.variant_id IS NULL;

  IF v_unlinked_items > 0 THEN
    RAISE EXCEPTION
      'Cannot cancel order %: % order item(s) are no longer linked to a product variant, so full inventory restoration is impossible',
      v_order.order_number, v_unlinked_items
      USING ERRCODE = '22023';
  END IF;

  -- 6. Lock every referenced variant in ascending UUID order (deadlock-free with place_order()),
  --    verify existence, and validate BIGINT bounds BEFORE mutating any row.
  FOR v_item IN
    SELECT
      oi.variant_id,
      SUM(oi.quantity)::BIGINT AS restore_qty
    FROM public.order_items AS oi
    WHERE oi.order_id = v_order.id
    GROUP BY oi.variant_id
    ORDER BY oi.variant_id
  LOOP
    v_restore_qty_bigint := v_item.restore_qty;

    IF v_restore_qty_bigint IS NULL OR v_restore_qty_bigint <= 0 OR v_restore_qty_bigint > 2147483647 THEN
      RAISE EXCEPTION
        'Cannot cancel order %: invalid restock quantity (%) for variant %',
        v_order.order_number, v_restore_qty_bigint, v_item.variant_id
        USING ERRCODE = '22023';
    END IF;

    SELECT pv.stock
    INTO v_current_stock
    FROM public.product_variants AS pv
    WHERE pv.id = v_item.variant_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION
        'Cannot cancel order %: product variant % no longer exists, so full inventory restoration is impossible',
        v_order.order_number, v_item.variant_id
        USING ERRCODE = 'P0002';
    END IF;

    v_new_stock_bigint := v_current_stock::BIGINT + v_restore_qty_bigint;
    IF v_new_stock_bigint < 0 OR v_new_stock_bigint > 2147483647 THEN
      RAISE EXCEPTION
        'Cannot cancel order %: restoring % unit(s) for variant % (current stock: %) would overflow integer inventory limit',
        v_order.order_number, v_restore_qty_bigint, v_item.variant_id, v_current_stock
        USING ERRCODE = '22003';
    END IF;

    v_restocked_units_bigint := v_restocked_units_bigint + v_restore_qty_bigint;
    IF v_restocked_units_bigint > 2147483647 THEN
      RAISE EXCEPTION
        'Cannot cancel order %: total restocked unit count exceeds integer limit',
        v_order.order_number
        USING ERRCODE = '22003';
    END IF;

    v_restoration_plan := v_restoration_plan || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'variant_id', v_item.variant_id,
        'previous_stock', v_current_stock,
        'restored_qty', v_restore_qty_bigint::INTEGER,
        'new_stock', v_new_stock_bigint::INTEGER
      )
    );
  END LOOP;

  -- 7. Transition order status atomically (defensive status predicate).
  UPDATE public.orders AS o
  SET status = 'cancelled'
  WHERE o.id = v_order.id
    AND o.status = 'pending_payment'
  RETURNING o.updated_at
  INTO v_updated_at;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order status changed concurrently; please refresh and retry'
      USING ERRCODE = '40001';
  END IF;

  -- 8. Apply validated stock restorations across already-locked variant rows.
  FOR v_plan IN
    SELECT
      x.variant_id,
      x.new_stock
    FROM pg_catalog.jsonb_to_recordset(v_restoration_plan) AS x(
      variant_id UUID,
      new_stock INTEGER
    )
    ORDER BY x.variant_id
  LOOP
    UPDATE public.product_variants AS pv
    SET stock = v_plan.new_stock
    WHERE pv.id = v_plan.variant_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION
        'Concurrent deletion detected for variant % during order % cancellation; transaction aborted',
        v_plan.variant_id, v_order.order_number
        USING ERRCODE = '40001';
    END IF;
  END LOOP;

  -- 9. Record immutable audit entry inside the same transaction.
  --    Only reached when 100% of line items were successfully restored.
  INSERT INTO public.admin_audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    reason,
    metadata
  )
  VALUES (
    v_actor_id,
    'order.cancelled',
    'order',
    v_order.id,
    v_reason,
    pg_catalog.jsonb_build_object(
      'order_number', v_order.order_number,
      'previous_status', v_order.status,
      'next_status', 'cancelled',
      'all_items_restored', true,
      'restocked_units', v_restocked_units_bigint::INTEGER,
      'restored_variants', v_restoration_plan
    )
  );

  RETURN QUERY
  SELECT
    v_order.id,
    v_order.order_number,
    v_order.status,
    'cancelled'::TEXT,
    v_restocked_units_bigint::INTEGER,
    false,
    v_updated_at;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. admin_adjust_variant_stock(p_variant_id, p_delta, p_reason)
--    Atomically adjusts inventory for a single product variant with:
--    - Explicit admin authorization check inside SECURITY DEFINER.
--    - Row-level locking (FOR UPDATE) to prevent lost updates.
--    - Overflow-safe bounds check (no abs() on -2147483648) & non-negative guard.
--    - Mandatory concise reason (3..500 chars) for inventory accountability.
--    - Audit record inserted in the same transaction.
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.admin_adjust_variant_stock(
  p_variant_id UUID,
  p_delta INTEGER,
  p_reason TEXT
)
RETURNS TABLE (
  variant_id UUID,
  product_id UUID,
  sku TEXT,
  previous_stock INTEGER,
  delta INTEGER,
  new_stock INTEGER,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_reason TEXT;
  v_variant RECORD;
  v_new_stock_bigint BIGINT;
  v_updated_at TIMESTAMPTZ;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: administrator privileges required'
      USING ERRCODE = '42501';
  END IF;

  IF p_variant_id IS NULL THEN
    RAISE EXCEPTION 'variant_id is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_delta IS NULL OR p_delta = 0 THEN
    RAISE EXCEPTION 'Stock adjustment delta must be a non-zero integer'
      USING ERRCODE = '22023';
  END IF;

  -- Check bounds without abs() to avoid INTEGER overflow on -2147483648.
  IF p_delta < -10000 OR p_delta > 10000 THEN
    RAISE EXCEPTION 'Stock adjustment delta must be between -10000 and 10000'
      USING ERRCODE = '22023';
  END IF;

  v_reason := NULLIF(pg_catalog.btrim(COALESCE(p_reason, '')), '');
  IF v_reason IS NULL
     OR pg_catalog.char_length(v_reason) < 3
     OR pg_catalog.char_length(v_reason) > 500 THEN
    RAISE EXCEPTION 'A valid reason (3 to 500 characters) is required for stock adjustments'
      USING ERRCODE = '22023';
  END IF;

  -- Lock the variant row exclusively before calculating next inventory level.
  SELECT
    pv.id,
    pv.product_id,
    pv.sku,
    pv.stock
  INTO v_variant
  FROM public.product_variants AS pv
  WHERE pv.id = p_variant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product variant % not found', p_variant_id
      USING ERRCODE = 'P0002';
  END IF;

  v_new_stock_bigint := v_variant.stock::BIGINT + p_delta::BIGINT;

  IF v_new_stock_bigint < 0 THEN
    RAISE EXCEPTION 'Insufficient stock: adjustment (current: %, delta: %) cannot result in negative inventory',
      v_variant.stock, p_delta
      USING ERRCODE = '22023';
  END IF;

  IF v_new_stock_bigint > 2147483647 THEN
    RAISE EXCEPTION 'Stock adjustment exceeds maximum supported inventory count'
      USING ERRCODE = '22003';
  END IF;

  UPDATE public.product_variants AS pv
  SET stock = v_new_stock_bigint::INTEGER
  WHERE pv.id = v_variant.id
  RETURNING pv.updated_at
  INTO v_updated_at;

  INSERT INTO public.admin_audit_logs (
    actor_id,
    action,
    entity_type,
    entity_id,
    reason,
    metadata
  )
  VALUES (
    v_actor_id,
    'variant.stock_adjusted',
    'product_variant',
    v_variant.id,
    v_reason,
    pg_catalog.jsonb_build_object(
      'sku', v_variant.sku,
      'product_id', v_variant.product_id,
      'previous_stock', v_variant.stock,
      'delta', p_delta,
      'new_stock', v_new_stock_bigint::INTEGER
    )
  );

  RETURN QUERY
  SELECT
    v_variant.id,
    v_variant.product_id,
    v_variant.sku,
    v_variant.stock,
    p_delta,
    v_new_stock_bigint::INTEGER,
    v_updated_at;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Least-Privilege Function Execute Grants
--    - Owned by the migration runner (postgres / schema owner in Supabase,
--      matching migrations 001-004).
--    - Strictly restricted to authenticated callers; each function independently
--      enforces auth.uid() IS NOT NULL AND public.is_admin().
--    - PUBLIC, anon, and service_role are explicitly revoked.
-- ----------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.admin_get_dashboard_stats(INTEGER)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_get_dashboard_stats(INTEGER)
  TO authenticated;

REVOKE ALL ON FUNCTION public.admin_transition_order_status(UUID, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_transition_order_status(UUID, TEXT, TEXT)
  TO authenticated;

REVOKE ALL ON FUNCTION public.admin_adjust_variant_stock(UUID, INTEGER, TEXT)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_adjust_variant_stock(UUID, INTEGER, TEXT)
  TO authenticated;

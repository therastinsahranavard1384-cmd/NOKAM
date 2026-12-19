-- ============================================================================
-- NOKAM Coffee Roasters — Migration 001: Initial PostgreSQL Schema
-- Target: Supabase (PostgreSQL 15+)
-- Phase 2.1 Security Remediation applied; do not execute until approved.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Utility Trigger Functions
-- ----------------------------------------------------------------------------

-- Automatically keeps updated_at synchronized in UTC on row updates.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_catalog
AS $$
BEGIN
  NEW.updated_at := pg_catalog.timezone('utc', pg_catalog.now());
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. profiles (1:1 extension of auth.users)
--    Signup identity model: Email-authenticated Supabase Auth accounts ONLY.
--    Passwords are NEVER stored in this table (managed exclusively by Supabase Auth).
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(btrim(full_name)) >= 2 AND char_length(full_name) <= 120),
  email TEXT NOT NULL UNIQUE CHECK (
    email = lower(btrim(email))
    AND email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'
  ),
  phone TEXT CHECK (phone IS NULL OR (char_length(btrim(phone)) >= 6 AND char_length(phone) <= 32)),
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  preferred_roast TEXT NOT NULL DEFAULT 'Medium Roast'
    CHECK (preferred_roast IN ('Light Roast', 'Medium Roast', 'Dark Roast', 'All Roasts')),
  preferred_brew_method TEXT NOT NULL DEFAULT 'Pour-Over'
    CHECK (preferred_brew_method IN ('Pour-Over', 'Espresso', 'Immersion', 'Moka Pot')),
  tasting_note_preference TEXT NOT NULL DEFAULT 'Balanced Sweetness & Clean Finish'
    CHECK (char_length(btrim(tasting_note_preference)) >= 2 AND char_length(tasting_note_preference) <= 160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Defense-in-depth: prevents regular authenticated users (or NULL-claim contexts)
-- from mutating role, email, id, or created_at.
-- MUST be SECURITY INVOKER so current_user reflects the real invoking role:
--   - PostgREST anon/authenticated/admin => current_user is 'anon'/'authenticated' (blocked)
--   - PostgREST service_role => current_user = 'service_role' AND auth.role() = 'service_role' (allowed)
--   - NULL-claim service_role => auth.role() IS NULL (blocked)
--   - auth.users sync trigger (SECURITY DEFINER owned by postgres) / SQL Editor => current_user = 'postgres' (allowed)
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_is_trusted_server BOOLEAN;
BEGIN
  v_is_trusted_server :=
    current_user IN ('postgres', 'supabase_admin')
    OR (
      current_user = 'service_role'
      AND COALESCE(auth.role(), '') = 'service_role'
    );

  IF NOT v_is_trusted_server THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Insufficient privileges to modify profile role';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Profile email cannot be modified directly';
    END IF;
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Profile ID is immutable';
    END IF;
    IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'created_at is immutable';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Automatically provisions a customer profile whenever a user registers via Supabase Auth.
-- Enforces email-required signup model and hardcodes role = 'customer' regardless of user metadata.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  derived_email TEXT;
  derived_name TEXT;
BEGIN
  derived_email := NULLIF(lower(btrim(COALESCE(NEW.email, ''))), '');
  IF derived_email IS NULL THEN
    RAISE EXCEPTION 'Email address is required for NOKAM customer registration';
  END IF;

  derived_name := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(split_part(derived_email, '@', 1), ''),
    'NOKAM Member'
  );

  derived_name := btrim(left(derived_name, 120));
  IF char_length(derived_name) < 2 THEN
    derived_name := 'NOKAM Member';
  END IF;

  INSERT INTO public.profiles (id, full_name, email, role)
  VALUES (
    NEW.id,
    derived_name,
    derived_email,
    'customer'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Safely synchronizes email updates from auth.users -> public.profiles.
-- Runs as SECURITY DEFINER (postgres) so trg_profiles_prevent_escalation permits the sync
-- while blocking all direct client API updates to profiles.email.
CREATE OR REPLACE FUNCTION public.sync_profile_email_from_auth()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  normalized_email TEXT;
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email THEN
    normalized_email := NULLIF(lower(btrim(COALESCE(NEW.email, ''))), '');
    IF normalized_email IS NULL THEN
      RAISE EXCEPTION 'Authenticated user email cannot be cleared';
    END IF;

    UPDATE public.profiles
    SET email = normalized_email
    WHERE id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_email_updated ON auth.users;
CREATE TRIGGER on_auth_user_email_updated
  AFTER UPDATE OF email ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_profile_email_from_auth();

-- ----------------------------------------------------------------------------
-- 3. products (Coffee catalog + full NOKAM editorial attributes)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_key TEXT UNIQUE,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) >= 2 AND char_length(name) <= 160),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  short_description TEXT NOT NULL CHECK (char_length(btrim(short_description)) >= 10),
  description TEXT NOT NULL CHECK (char_length(btrim(description)) >= 10),
  category TEXT NOT NULL CHECK (category IN ('Espresso', 'Filter', 'Specialty')),
  categories TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]
    CHECK (categories <@ ARRAY['Espresso', 'Filter', 'Specialty']::TEXT[] AND cardinality(categories) >= 1),
  CONSTRAINT chk_products_category_in_categories CHECK (category = ANY (categories)),
  roast_level TEXT NOT NULL CHECK (char_length(btrim(roast_level)) >= 2),
  origin TEXT NOT NULL CHECK (char_length(btrim(origin)) >= 2),
  processing_method TEXT NOT NULL CHECK (char_length(btrim(processing_method)) >= 2),
  tasting_notes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]
    CHECK (cardinality(tasting_notes) >= 1),
  brew_recommendation TEXT NOT NULL CHECK (char_length(btrim(brew_recommendation)) >= 2),
  featured_rank INTEGER NOT NULL DEFAULT 100 CHECK (featured_rank >= 1),
  image_url TEXT NOT NULL CHECK (char_length(btrim(image_url)) >= 1),
  image_alt TEXT NOT NULL CHECK (char_length(btrim(image_alt)) >= 5),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_products_active_rank
  ON public.products(is_active, featured_rank)
  WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_categories_gin ON public.products USING GIN (categories);

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. product_variants (Weight options, pricing, inventory & SKU per product)
--    Weight format supports current '250g'/'1kg' and future metric bag weights.
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  weight TEXT NOT NULL CHECK (weight ~ '^[1-9][0-9]{0,3}(g|kg)$'),
  weight_full_label TEXT NOT NULL CHECK (char_length(btrim(weight_full_label)) >= 3),
  price NUMERIC(10, 2) NOT NULL CHECK (price > 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sku TEXT NOT NULL UNIQUE CHECK (char_length(btrim(sku)) >= 3),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (product_id, weight),
  CONSTRAINT product_variants_id_product_unique UNIQUE (id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_product_variants_active_stock
  ON public.product_variants(product_id, is_active, stock);

DROP TRIGGER IF EXISTS trg_product_variants_updated_at ON public.product_variants;
CREATE TRIGGER trg_product_variants_updated_at
  BEFORE UPDATE ON public.product_variants
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. addresses (Customer saved shipping addresses)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(btrim(full_name)) >= 2 AND char_length(full_name) <= 120),
  phone TEXT NOT NULL CHECK (char_length(btrim(phone)) >= 6 AND char_length(phone) <= 32),
  province TEXT NOT NULL CHECK (char_length(btrim(province)) >= 2 AND char_length(province) <= 100),
  city TEXT NOT NULL CHECK (char_length(btrim(city)) >= 2 AND char_length(city) <= 100),
  postal_code TEXT NOT NULL CHECK (char_length(btrim(postal_code)) >= 4 AND char_length(postal_code) <= 24),
  address TEXT NOT NULL CHECK (char_length(btrim(address)) >= 5 AND char_length(address) <= 500),
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_addresses_user_id ON public.addresses(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_addresses_single_default
  ON public.addresses(user_id)
  WHERE is_default = true;

DROP TRIGGER IF EXISTS trg_addresses_updated_at ON public.addresses;
CREATE TRIGGER trg_addresses_updated_at
  BEFORE UPDATE ON public.addresses
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. cart_items (Persistent shopping bag synced per authenticated user)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  UNIQUE (user_id, variant_id),
  CONSTRAINT fk_cart_items_variant_product
    FOREIGN KEY (variant_id, product_id)
    REFERENCES public.product_variants(id, product_id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_cart_items_user_id ON public.cart_items(user_id);

DROP TRIGGER IF EXISTS trg_cart_items_updated_at ON public.cart_items;
CREATE TRIGGER trg_cart_items_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. orders (Server-verified customer orders + shipping snapshot)
-- ----------------------------------------------------------------------------

CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START WITH 1001 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  order_number TEXT NOT NULL UNIQUE,
  idempotency_key TEXT CHECK (
    idempotency_key IS NULL
    OR (
      char_length(btrim(idempotency_key)) BETWEEN 8 AND 128
      AND idempotency_key = btrim(idempotency_key)
    )
  ),
  idempotency_request_hash TEXT CHECK (
    idempotency_request_hash IS NULL
    OR idempotency_request_hash ~ '^[a-f0-9]{64}$'
  ),
  CONSTRAINT chk_orders_idempotency_pair CHECK (
    (idempotency_key IS NULL) = (idempotency_request_hash IS NULL)
  ),
  CONSTRAINT orders_user_idempotency_unique UNIQUE (user_id, idempotency_key),
  CONSTRAINT orders_id_user_unique UNIQUE (id, user_id),
  status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN (
      'pending_payment',
      'paid',
      'processing',
      'roasted',
      'shipped',
      'delivered',
      'cancelled',
      'refunded'
    )),
  subtotal NUMERIC(10, 2) NOT NULL CHECK (subtotal >= 0),
  shipping_cost NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0),
  total NUMERIC(10, 2) NOT NULL CHECK (total >= 0 AND total = subtotal + shipping_cost),
  -- Bounded immutable snapshot of shipping details at order creation time
  shipping_full_name TEXT NOT NULL CHECK (char_length(btrim(shipping_full_name)) >= 2 AND char_length(shipping_full_name) <= 120),
  shipping_phone TEXT NOT NULL CHECK (char_length(btrim(shipping_phone)) >= 6 AND char_length(shipping_phone) <= 32),
  shipping_province TEXT NOT NULL CHECK (char_length(btrim(shipping_province)) >= 2 AND char_length(shipping_province) <= 100),
  shipping_city TEXT NOT NULL CHECK (char_length(btrim(shipping_city)) >= 2 AND char_length(shipping_city) <= 100),
  shipping_postal_code TEXT NOT NULL CHECK (char_length(btrim(shipping_postal_code)) >= 4 AND char_length(shipping_postal_code) <= 24),
  shipping_address TEXT NOT NULL CHECK (char_length(btrim(shipping_address)) >= 5 AND char_length(shipping_address) <= 500),
  notes TEXT CHECK (notes IS NULL OR char_length(notes) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_orders_user_created ON public.orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. order_items (Immutable product/price snapshots at time of purchase)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL CHECK (char_length(btrim(product_name)) >= 2),
  weight TEXT NOT NULL CHECK (weight ~ '^[1-9][0-9]{0,3}(g|kg)$'),
  sku TEXT NOT NULL CHECK (char_length(btrim(sku)) >= 3),
  unit_price NUMERIC(10, 2) NOT NULL CHECK (unit_price > 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 20),
  total_price NUMERIC(10, 2) NOT NULL CHECK (total_price = unit_price * quantity),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON public.order_items(product_id);

-- ----------------------------------------------------------------------------
-- 9. payments (Server-managed payment transactions; hidden from regular users)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_payments_order_owner
    FOREIGN KEY (order_id, user_id)
    REFERENCES public.orders(id, user_id)
    ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK (char_length(btrim(provider)) >= 2),
  idempotency_key TEXT NOT NULL UNIQUE CHECK (char_length(btrim(idempotency_key)) BETWEEN 8 AND 128),
  gateway_session_id TEXT UNIQUE,
  transaction_ref_id TEXT UNIQUE,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (char_length(currency) = 3),
  status TEXT NOT NULL DEFAULT 'initiated'
    CHECK (status IN ('initiated', 'pending', 'verified', 'failed', 'cancelled', 'refunded')),
  gateway_payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT chk_payments_verified_timestamp CHECK (
    status <> 'verified' OR verified_at IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_payments_order_id ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
-- Guarantees at most one verified payment per order (prevents double-payment).
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_one_verified_per_order
  ON public.payments(order_id)
  WHERE status = 'verified';

DROP TRIGGER IF EXISTS trg_payments_updated_at ON public.payments;
CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Enforces payment <-> order amount & ownership consistency at the database layer.
-- SECURITY INVOKER: only postgres/supabase_admin/service_role hold write GRANTs on payments.
CREATE OR REPLACE FUNCTION public.validate_payment_order_consistency()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_order RECORD;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.order_id IS DISTINCT FROM OLD.order_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.amount IS DISTINCT FROM OLD.amount
       OR NEW.currency IS DISTINCT FROM OLD.currency THEN
      RAISE EXCEPTION 'Payment order reference, owner, amount, and currency are immutable';
    END IF;

    IF OLD.status = 'verified' AND NEW.status NOT IN ('verified', 'refunded') THEN
      RAISE EXCEPTION 'Verified payments can only transition to refunded';
    END IF;

    IF OLD.status = 'refunded' AND NEW.status <> 'refunded' THEN
      RAISE EXCEPTION 'Refunded payments cannot transition to another status';
    END IF;
  END IF;

  SELECT o.user_id, o.total
  INTO v_order
  FROM public.orders o
  WHERE o.id = NEW.order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Referenced order % does not exist', NEW.order_id;
  END IF;

  IF NEW.user_id IS DISTINCT FROM v_order.user_id THEN
    RAISE EXCEPTION 'Payment user_id must match order owner';
  END IF;

  IF NEW.amount IS DISTINCT FROM v_order.total THEN
    RAISE EXCEPTION 'Payment amount (%) must equal order total (%)', NEW.amount, v_order.total;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_payments_validate_order ON public.payments;
CREATE TRIGGER trg_payments_validate_order
  BEFORE INSERT OR UPDATE ON public.payments
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_payment_order_consistency();

-- Protects order financial columns, ownership, idempotency, shipping snapshots,
-- and restricts payment-related status transitions ('paid', 'refunded') strictly
-- to trusted server/service_role routines backed by verified/refunded payments.
-- MUST be SECURITY INVOKER so current_user reflects the real invoking role
-- (inside SECURITY DEFINER, current_user would always be the function owner).
CREATE OR REPLACE FUNCTION public.prevent_order_financial_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_is_trusted_server BOOLEAN;
BEGIN
  v_is_trusted_server :=
    current_user IN ('postgres', 'supabase_admin')
    OR (
      current_user = 'service_role'
      AND COALESCE(auth.role(), '') = 'service_role'
    );

  IF NOT v_is_trusted_server THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.order_number IS DISTINCT FROM OLD.order_number
       OR NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
       OR NEW.idempotency_request_hash IS DISTINCT FROM OLD.idempotency_request_hash
       OR NEW.subtotal IS DISTINCT FROM OLD.subtotal
       OR NEW.shipping_cost IS DISTINCT FROM OLD.shipping_cost
       OR NEW.total IS DISTINCT FROM OLD.total
       OR NEW.shipping_full_name IS DISTINCT FROM OLD.shipping_full_name
       OR NEW.shipping_phone IS DISTINCT FROM OLD.shipping_phone
       OR NEW.shipping_province IS DISTINCT FROM OLD.shipping_province
       OR NEW.shipping_city IS DISTINCT FROM OLD.shipping_city
       OR NEW.shipping_postal_code IS DISTINCT FROM OLD.shipping_postal_code
       OR NEW.shipping_address IS DISTINCT FROM OLD.shipping_address
       OR NEW.notes IS DISTINCT FROM OLD.notes
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Order financial totals, snapshots, and immutable fields cannot be altered directly';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NEW.status IN ('paid', 'refunded') THEN
        RAISE EXCEPTION 'Payment status transitions require trusted server verification';
      END IF;

      -- Prevent jumping an unpaid or cancelled order directly into fulfillment states via client/admin REST calls.
      IF OLD.status IN ('pending_payment', 'cancelled')
         AND NEW.status NOT IN ('pending_payment', 'cancelled') THEN
        RAISE EXCEPTION 'Unpaid or cancelled orders cannot enter fulfillment without verified payment';
      END IF;

      IF OLD.status = 'refunded' AND NEW.status <> 'refunded' THEN
        RAISE EXCEPTION 'Refunded orders cannot transition to another status';
      END IF;

      IF OLD.status NOT IN ('pending_payment', 'cancelled') AND NEW.status = 'pending_payment' THEN
        RAISE EXCEPTION 'Orders cannot revert to pending_payment';
      END IF;
    END IF;
  END IF;

  -- Even for trusted server routines, require a matching verified/refunded payment record
  -- before setting payment-settled statuses on orders.
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'paid' THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.payments p
        WHERE p.order_id = NEW.id
          AND p.user_id = NEW.user_id
          AND p.amount = NEW.total
          AND p.status = 'verified'
          AND p.verified_at IS NOT NULL
      ) THEN
        RAISE EXCEPTION 'Order cannot transition to paid without a verified matching payment record';
      END IF;
    ELSIF NEW.status = 'refunded' THEN
      IF NOT EXISTS (
        SELECT 1
        FROM public.payments p
        WHERE p.order_id = NEW.id
          AND p.user_id = NEW.user_id
          AND p.amount = NEW.total
          AND p.status = 'refunded'
      ) THEN
        RAISE EXCEPTION 'Order cannot transition to refunded without a refunded matching payment record';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_protect_financials ON public.orders;
CREATE TRIGGER trg_orders_protect_financials
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_order_financial_mutation();

-- ----------------------------------------------------------------------------
-- 10. contact_messages
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) >= 2 AND char_length(name) <= 120),
  email TEXT NOT NULL CHECK (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  subject TEXT NOT NULL DEFAULT 'General Inquiry' CHECK (char_length(btrim(subject)) >= 2 AND char_length(subject) <= 120),
  message TEXT NOT NULL CHECK (char_length(btrim(message)) >= 10 AND char_length(message) <= 4000),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON public.contact_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_messages_status ON public.contact_messages(status);

DROP TRIGGER IF EXISTS trg_contact_messages_updated_at ON public.contact_messages;
CREATE TRIGGER trg_contact_messages_updated_at
  BEFORE UPDATE ON public.contact_messages
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 11. newsletter_subscribers
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL CHECK (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$'),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_newsletter_subscribers_email_lower
  ON public.newsletter_subscribers (lower(email));

DROP TRIGGER IF EXISTS trg_newsletter_subscribers_updated_at ON public.newsletter_subscribers;
CREATE TRIGGER trg_newsletter_subscribers_updated_at
  BEFORE UPDATE ON public.newsletter_subscribers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 12. Restrict direct RPC execution of internal trigger functions
-- ----------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_profile_privilege_escalation() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_profile_email_from_auth() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_payment_order_consistency() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_order_financial_mutation() FROM PUBLIC, anon, authenticated;

-- ============================================================================
-- NOKAM Coffee Roasters — Migration 006: Security Helper Hardening
-- Target: Supabase (PostgreSQL 15+)
-- Scope: Defense-in-depth hardening ONLY (do not execute until reviewed).
--
-- Dependencies:
--   - 001_initial_schema.sql (public.profiles)
--   - 002_rls_policies.sql   (public.is_admin(), public.current_profile_role(),
--                             RLS policies referencing both helpers)
--
-- Changes:
--   1. Hardens public.is_admin() with SET search_path = pg_catalog, pg_temp
--      and explicit schema-qualified table, function, type, and operators.
--   2. Hardens public.current_profile_role() with the exact same pattern.
--   3. Preserves exact function signatures, return types, STABLE volatility,
--      SECURITY DEFINER mode, function OIDs (no dependent policy disruption),
--      ownership expectations (postgres / original migration runner), and
--      effective EXECUTE grants (authenticated, service_role only).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. public.is_admin()
--    Checks whether the current authenticated user (auth.uid()) has
--    role = 'admin' in public.profiles without recursive RLS evaluation.
--    Returns FALSE when auth.uid() is NULL or no matching admin row exists.
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id OPERATOR(pg_catalog.=) auth.uid()
      AND p.role OPERATOR(pg_catalog.=) 'admin'::pg_catalog.text
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin()
  TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. public.current_profile_role()
--    Returns the persisted role for the current authenticated user (auth.uid())
--    from public.profiles without recursive RLS evaluation.
--    Returns NULL when auth.uid() is NULL or no profile row exists.
--    Referenced by RLS policy "profiles_update_own" (WITH CHECK).
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_profile_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $$
  SELECT p.role
  FROM public.profiles AS p
  WHERE p.id OPERATOR(pg_catalog.=) auth.uid();
$$;

REVOKE ALL ON FUNCTION public.current_profile_role()
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_profile_role()
  TO authenticated, service_role;

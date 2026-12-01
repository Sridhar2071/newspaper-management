-- ============================================================================
-- Phase 5 Incremental Permission Migration: Least-Privilege Authenticated Grants
-- ============================================================================
-- STATUS: PROPOSED ONLY — NOT EXECUTED.
-- Note: supabase/schema.sql revokes `anon` access and relies on default table
-- privileges for `authenticated`, without explicit GRANT statements. Run this
-- migration if your project does not have default table privileges granted to
-- `authenticated`.
--
-- Security Guarantees:
--   - Grants strictly minimal privileges only to `authenticated`.
--   - Keeps all `anon` / `PUBLIC` access revoked.
--   - Leaves all existing RLS policies (public.is_admin() / own-row) intact.
-- ============================================================================

BEGIN;

GRANT USAGE ON SCHEMA public TO authenticated;

-- Read-only lookups required by Customer Management & RPC validation
GRANT SELECT ON TABLE public.admin_profiles TO authenticated;
GRANT SELECT ON TABLE public.delivery_boys TO authenticated;
GRANT SELECT ON TABLE public.delivery_routes TO authenticated;
GRANT SELECT ON TABLE public.billing_settings TO authenticated;

-- Customer Management CRUD tables (no DELETE granted; RLS enforces public.is_admin())
GRANT SELECT, INSERT, UPDATE ON TABLE public.customers TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.customer_route_assignments TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.customer_registration_requests TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

COMMIT;

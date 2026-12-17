-- ============================================================================
-- Incremental Security Hardening: Least-Privilege Table, Schema & Trigger Grants
-- ============================================================================
-- STATUS: PROPOSED FOR HOSTED SUPABASE EXECUTION — NOT YET EXECUTED ON PROD.
-- Target: Newspaper Management PostgreSQL database after migrations
--         202611270001 through 202612010004.
--
-- Fixes & Guarantees:
--   1. Drops any lingering 202611300001 (7/8/3-arg) overloaded RPC signatures.
--   2. Revokes CREATE on public and extensions schemas from PUBLIC/anon/authenticated
--      while keeping USAGE on public required for Customer Portal RPCs.
--   3. Resets all inherited table-level and column-level ACLs (including TRUNCATE,
--      TRIGGER, REFERENCES, and unnecessary DELETE/INSERT privileges) across all
--      10 application tables.
--   4. Restores strictly minimal table/column privileges derived from app usage:
--        - customer_accounts exposes only non-secret status metadata to Admin.
--        - customer_login_attempts allows zero direct client access.
--        - No table allows TRUNCATE, TRIGGER, REFERENCES, or DELETE via authenticated.
--        - anon retains zero direct table privileges on any business table.
--   5. Revokes unnecessary EXECUTE privileges on all 9 trigger functions and on
--      internal helper _compute_customer_portal_counts from PUBLIC/anon/authenticated.
--   6. Preserves all required Customer Portal (anon/authenticated) and Admin
--      (authenticated + is_admin) RPC execution permissions.
--   7. Restricts future default table and sequence privileges for postgres role.
--   8. Asserts every SECURITY DEFINER function in schema public has an explicit
--      search_path setting.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Drop obsolete 202611300001 RPC overloads if still present
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.admin_create_customer(
  text, text, text, text, text, date, uuid
);
DROP FUNCTION IF EXISTS public.admin_update_customer(
  uuid, text, text, text, text, text, date, uuid
);
DROP FUNCTION IF EXISTS public.admin_approve_registration_request(
  uuid, uuid, date
);

-- ----------------------------------------------------------------------------
-- 2. Harden schema CREATE privileges while preserving USAGE on public for RPCs
-- ----------------------------------------------------------------------------
REVOKE CREATE ON SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA public TO anon, authenticated;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_namespace n
    WHERE n.nspname = 'extensions'
      AND pg_has_role(current_user, n.nspowner, 'USAGE')
  ) THEN
    EXECUTE 'REVOKE CREATE ON SCHEMA extensions FROM PUBLIC, anon, authenticated';
  ELSE
    RAISE NOTICE 'Skipped REVOKE CREATE ON SCHEMA extensions: current role (%) does not own schema extensions.', current_user;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Reset all inherited table-level & column-level privileges on all 10 tables
-- ----------------------------------------------------------------------------
REVOKE ALL ON TABLE
  public.admin_profiles,
  public.delivery_boys,
  public.delivery_routes,
  public.customers,
  public.customer_route_assignments,
  public.customer_registration_requests,
  public.billing_settings,
  public.monthly_payments,
  public.customer_accounts,
  public.customer_login_attempts
FROM PUBLIC, anon, authenticated;

-- Separately revoke any column-level privileges held by PUBLIC/anon/authenticated
-- before re-granting only the safe customer_accounts columns.
DO $$
DECLARE
  v_col record;
BEGIN
  FOR v_col IN
    SELECT DISTINCT table_name, column_name, grantee
    FROM information_schema.column_privileges
    WHERE table_schema = 'public'
      AND grantee IN ('PUBLIC', 'anon', 'authenticated')
      AND table_name IN (
        'admin_profiles',
        'delivery_boys',
        'delivery_routes',
        'customers',
        'customer_route_assignments',
        'customer_registration_requests',
        'billing_settings',
        'monthly_payments',
        'customer_accounts',
        'customer_login_attempts'
      )
  LOOP
    EXECUTE format(
      'REVOKE ALL (%I) ON TABLE public.%I FROM %s',
      v_col.column_name,
      v_col.table_name,
      CASE
        WHEN v_col.grantee = 'PUBLIC' THEN 'PUBLIC'
        ELSE quote_ident(v_col.grantee)
      END
    );
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 4. Restore strictly minimal table & column privileges for authenticated Admin
--    (Zero TRUNCATE, TRIGGER, REFERENCES, or DELETE; zero anon table access)
-- ----------------------------------------------------------------------------
GRANT SELECT ON TABLE public.admin_profiles TO authenticated;
GRANT SELECT ON TABLE public.delivery_routes TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.billing_settings TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.customer_registration_requests TO authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.delivery_boys TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.customers TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.customer_route_assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.monthly_payments TO authenticated;

-- Protect password_hash, session_token_hash, session_expires_at, created_by_admin_id
GRANT SELECT (
  id,
  customer_id,
  is_enabled,
  last_login_at,
  created_at,
  updated_at
) ON TABLE public.customer_accounts TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Revoke unnecessary EXECUTE on all trigger functions & internal helpers
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.set_updated_at()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_admin_profile_identity()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_customer_route_assignment()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_mismatched_route_boy_change()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_monthly_payments_immutability()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_active_delivery_boy_assignment()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_deactivating_boy_with_active_customers()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_active_boy_on_customer_reactivation()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.invalidate_customer_session_on_deactivation()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._compute_customer_portal_counts(uuid)
  FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. Explicitly preserve required Customer & Admin RPC EXECUTE permissions
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.public_submit_registration_request(text, text)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_submit_registration_request(text, text)
  TO anon, authenticated;

REVOKE ALL ON FUNCTION public.customer_login(text, text)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_login(text, text)
  TO anon, authenticated;

REVOKE ALL ON FUNCTION public.customer_get_dashboard(text)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_get_dashboard(text)
  TO anon, authenticated;

REVOKE ALL ON FUNCTION public.customer_logout(text)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_logout(text)
  TO anon, authenticated;

REVOKE ALL ON FUNCTION public.is_admin()
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin()
  TO authenticated;

REVOKE ALL ON FUNCTION public.admin_set_delivery_boy_status(uuid, boolean)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_delivery_boy_status(uuid, boolean)
  TO authenticated;

REVOKE ALL ON FUNCTION public.admin_create_customer(
  text, text, text, text, text, date, date, uuid
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_customer(
  text, text, text, text, text, date, date, uuid
) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_customer(
  uuid, text, text, text, text, text, date, date, uuid
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_customer(
  uuid, text, text, text, text, text, date, date, uuid
) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_approve_registration_request(
  uuid, uuid, date, date
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_approve_registration_request(
  uuid, uuid, date, date
) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_record_rolling_payment(
  uuid, date, date, date, text, date
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_record_rolling_payment(
  uuid, date, date, date, text, date
) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_set_customer_credentials(
  uuid, text, boolean
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_customer_credentials(
  uuid, text, boolean
) TO authenticated;

-- ----------------------------------------------------------------------------
-- 7. Restrict future default privileges for table-creating owner role (postgres)
-- ----------------------------------------------------------------------------
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 8. Verify every SECURITY DEFINER function in public has an explicit search_path
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_missing_search_path text;
BEGIN
  SELECT string_agg(p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', ', ')
    INTO v_missing_search_path
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.prosecdef = true
     AND NOT EXISTS (
       SELECT 1
       FROM unnest(COALESCE(p.proconfig, ARRAY[]::text[])) AS cfg
       WHERE cfg LIKE 'search_path=%'
     );

  IF v_missing_search_path IS NOT NULL THEN
    RAISE EXCEPTION
      'Security hardening check failed: SECURITY DEFINER function(s) missing explicit search_path: %',
      v_missing_search_path;
  END IF;
END $$;

COMMIT;

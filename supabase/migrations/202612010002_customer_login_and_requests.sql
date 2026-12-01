-- ============================================================================
-- Incremental Migration: Customer Subscription Requests & Customer Login
-- ============================================================================
-- STATUS: PROPOSED ONLY — DO NOT EXECUTE WITHOUT EXPLICIT APPROVAL.
-- Target: Newspaper Management Supabase PostgreSQL database after 202612010001.
--
-- Features & Security Guarantees:
--   - Stores customer portal credentials in public.customer_accounts linked 1:1
--     to public.customers(id) using pgcrypto bcrypt (cost factor 10) password
--     hashes and SHA-256 hashed opaque session tokens (never plaintext).
--   - Tracks server-side failed login throttling per mobile number in
--     public.customer_login_attempts with zero direct anon/authenticated access.
--   - Keeps all existing Admin RLS policies and anon revocations intact.
--   - Never exposes password_hash or session_token_hash even to authenticated reads.
--   - Allows unauthenticated callers ONLY to:
--       1. Submit a subscription request (name + mobile) via public RPC.
--       2. Log in with mobile + password via SECURITY DEFINER RPC.
--       3. Read only their own (full_name, paid_months_count, pending_months_count)
--          using their active session token.
--       4. Log out via customer_logout.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ----------------------------------------------------------------------------
-- 1. Customer Login Credentials Table (Admin-managed, zero direct anon access)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL UNIQUE REFERENCES public.customers(id) ON DELETE CASCADE,
  password_hash text NOT NULL CHECK (char_length(password_hash) >= 20),
  is_enabled boolean NOT NULL DEFAULT true,
  session_token_hash text,
  session_expires_at timestamptz,
  created_by_admin_id uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_customer_accounts_session_hash
  ON public.customer_accounts (session_token_hash)
  WHERE session_token_hash IS NOT NULL;

DROP TRIGGER IF EXISTS trg_customer_accounts_updated_at ON public.customer_accounts;
CREATE TRIGGER trg_customer_accounts_updated_at
  BEFORE UPDATE ON public.customer_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

REVOKE ALL ON TABLE public.customer_accounts FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, customer_id, is_enabled, last_login_at, created_at, updated_at)
  ON TABLE public.customer_accounts TO authenticated;

ALTER TABLE public.customer_accounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "customer_accounts_admin_select" ON public.customer_accounts;
CREATE POLICY "customer_accounts_admin_select"
  ON public.customer_accounts
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 2. Server-Side Login Attempt Throttle Table (SECURITY DEFINER access only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customer_login_attempts (
  mobile_number text PRIMARY KEY CHECK (mobile_number ~ '^[6-9][0-9]{9}$'),
  failed_attempts integer NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  first_failed_at timestamptz,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

DROP TRIGGER IF EXISTS trg_customer_login_attempts_updated_at ON public.customer_login_attempts;
CREATE TRIGGER trg_customer_login_attempts_updated_at
  BEFORE UPDATE ON public.customer_login_attempts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

REVOKE ALL ON TABLE public.customer_login_attempts FROM PUBLIC, anon, authenticated;
ALTER TABLE public.customer_login_attempts ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 3. Internal helper: compute exact paid & due pending rolling month counts
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._compute_customer_portal_counts(
  p_customer_id uuid
)
RETURNS TABLE (
  full_name text,
  paid_months_count integer,
  pending_months_count integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_customer public.customers%ROWTYPE;
  v_local_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_paid_count integer := 0;
  v_pending_count integer := 0;
  v_cycle integer := 1;
  v_p_start date;
  v_p_end date;
BEGIN
  SELECT *
    INTO v_customer
    FROM public.customers c
   WHERE c.id = p_customer_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer record not found.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Paid months count all actual persisted paid records (both 'rolling' and
  -- 'legacy_calendar'), matching paymentRecords.filter(status === 'paid').
  SELECT count(*)::integer
    INTO v_paid_count
    FROM public.monthly_payments mp
   WHERE mp.customer_id = p_customer_id
     AND mp.status = 'paid';

  -- Pending months count only genuinely due rolling periods:
  -- 1) Persisted 'rolling' pending rows whose due_date <= v_local_today
  --    (excluding future pending rows and excluding 'legacy_calendar' rows,
  --    consistent with buildRollingPaymentItems in paymentUtils.ts).
  SELECT count(*)::integer
    INTO v_pending_count
    FROM public.monthly_payments mp
   WHERE mp.customer_id = p_customer_id
     AND mp.period_type = 'rolling'
     AND mp.status = 'pending'
     AND mp.period_start_date IS NOT NULL
     AND mp.period_end_date IS NOT NULL
     AND mp.due_date IS NOT NULL
     AND mp.due_date <= v_local_today;

  -- 2) Completed unpaid rolling anniversary cycles (period_end_date <= v_local_today)
  --    for active customers that do not already exist in monthly_payments.
  IF v_customer.status = 'active' AND v_customer.subscription_start_date IS NOT NULL THEN
    LOOP
      v_p_start := (
        v_customer.subscription_start_date +
        make_interval(months => v_cycle - 1)
      )::date;
      v_p_end := (
        v_customer.subscription_start_date +
        make_interval(months => v_cycle)
      )::date;

      EXIT WHEN v_p_end > v_local_today;

      IF NOT EXISTS (
        SELECT 1
          FROM public.monthly_payments mp
         WHERE mp.customer_id = p_customer_id
           AND mp.period_type = 'rolling'
           AND mp.period_start_date = v_p_start
           AND mp.period_end_date = v_p_end
      ) THEN
        v_pending_count := v_pending_count + 1;
      END IF;

      v_cycle := v_cycle + 1;
      IF v_cycle > 1200 THEN
        EXIT;
      END IF;
    END LOOP;
  END IF;

  RETURN QUERY
  SELECT
    v_customer.full_name,
    v_paid_count,
    v_pending_count;
END;
$$;

REVOKE ALL ON FUNCTION public._compute_customer_portal_counts(uuid) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. Public Subscription Request Submission (Name + 10-digit Mobile)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.public_submit_registration_request(
  p_full_name text,
  p_mobile_number text
)
RETURNS TABLE (
  id uuid,
  full_name text,
  mobile_number text,
  requested_date date,
  request_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text := trim(COALESCE(p_full_name, ''));
  v_mobile text := trim(COALESCE(p_mobile_number, ''));
  v_local_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_inserted public.customer_registration_requests%ROWTYPE;
BEGIN
  IF char_length(v_name) < 2 THEN
    RAISE EXCEPTION 'Full name must be at least 2 characters.'
      USING ERRCODE = '22023';
  END IF;

  IF v_mobile !~ '^[6-9][0-9]{9}$' THEN
    RAISE EXCEPTION 'Enter a valid 10-digit Indian mobile number starting with 6-9.'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.customers c
     WHERE c.mobile_number = v_mobile
  ) THEN
    RAISE EXCEPTION 'An active or existing subscriber account already uses this mobile number.'
      USING ERRCODE = '23505';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM public.customer_registration_requests r
     WHERE r.mobile_number = v_mobile
       AND r.request_status = 'pending'
  ) THEN
    RAISE EXCEPTION 'A pending subscription request already exists for this mobile number.'
      USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.customer_registration_requests (
    full_name,
    mobile_number,
    house_number,
    street_name,
    area,
    requested_date,
    preferred_delivery_boy_id,
    notes,
    request_status
  )
  VALUES (
    v_name,
    v_mobile,
    'Pending Admin Entry',
    'Pending Admin Entry',
    'Pending Admin Entry',
    v_local_today,
    NULL,
    'Submitted by customer via app',
    'pending'
  )
  RETURNING * INTO v_inserted;

  RETURN QUERY
  SELECT
    v_inserted.id,
    v_inserted.full_name,
    v_inserted.mobile_number,
    v_inserted.requested_date,
    v_inserted.request_status;
END;
$$;

REVOKE ALL ON FUNCTION public.public_submit_registration_request(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_submit_registration_request(text, text) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. Admin RPC: Create or Manage Customer Login Credentials
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_customer_credentials(
  p_customer_id uuid,
  p_password text DEFAULT NULL,
  p_is_enabled boolean DEFAULT NULL
)
RETURNS TABLE (
  customer_id uuid,
  is_enabled boolean,
  last_login_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_admin_id uuid;
  v_customer public.customers%ROWTYPE;
  v_existing public.customer_accounts%ROWTYPE;
  v_saved public.customer_accounts%ROWTYPE;
  v_has_new_password boolean := (p_password IS NOT NULL);
  v_next_enabled boolean;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin privileges required.'
      USING ERRCODE = '42501';
  END IF;

  SELECT ap.id
    INTO v_admin_id
    FROM public.admin_profiles ap
   WHERE ap.auth_user_id = auth.uid();

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Admin profile record not found.'
      USING ERRCODE = '42501';
  END IF;

  IF p_customer_id IS NULL THEN
    RAISE EXCEPTION 'Customer identifier is required.'
      USING ERRCODE = '23502';
  END IF;

  SELECT c.*
    INTO v_customer
    FROM public.customers c
   WHERE c.id = p_customer_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer record not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_has_new_password THEN
    IF char_length(trim(p_password)) = 0 THEN
      RAISE EXCEPTION 'Customer login password cannot be empty or whitespace only.'
        USING ERRCODE = '22023';
    END IF;

    IF char_length(p_password) < 6 THEN
      RAISE EXCEPTION 'Customer login password must be at least 6 characters.'
        USING ERRCODE = '22023';
    END IF;
  END IF;

  SELECT *
    INTO v_existing
    FROM public.customer_accounts ca
   WHERE ca.customer_id = p_customer_id
   FOR UPDATE;

  IF NOT FOUND THEN
    IF NOT v_has_new_password THEN
      RAISE EXCEPTION 'Password (minimum 6 characters) is required when creating customer login credentials.'
        USING ERRCODE = '22023';
    END IF;

    v_next_enabled := COALESCE(p_is_enabled, true);

    INSERT INTO public.customer_accounts (
      customer_id,
      password_hash,
      is_enabled,
      created_by_admin_id
    )
    VALUES (
      p_customer_id,
      extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
      v_next_enabled,
      v_admin_id
    )
    RETURNING * INTO v_saved;
  ELSE
    v_next_enabled := COALESCE(p_is_enabled, v_existing.is_enabled);

    UPDATE public.customer_accounts ca
       SET password_hash = CASE
             WHEN v_has_new_password
               THEN extensions.crypt(p_password, extensions.gen_salt('bf', 10))
             ELSE ca.password_hash
           END,
           is_enabled = v_next_enabled,
           session_token_hash = CASE
             WHEN NOT v_next_enabled OR v_has_new_password
               THEN NULL
             ELSE ca.session_token_hash
           END,
           session_expires_at = CASE
             WHEN NOT v_next_enabled OR v_has_new_password
               THEN NULL
             ELSE ca.session_expires_at
           END
     WHERE ca.customer_id = p_customer_id
     RETURNING * INTO v_saved;
  END IF;

  IF v_has_new_password OR p_is_enabled = true THEN
    DELETE FROM public.customer_login_attempts cla
     WHERE cla.mobile_number = v_customer.mobile_number;
  END IF;

  RETURN QUERY
  SELECT
    v_saved.customer_id,
    v_saved.is_enabled,
    v_saved.last_login_at,
    v_saved.updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_customer_credentials(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_customer_credentials(uuid, text, boolean) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. Customer Portal RPCs: Login, Read Dashboard Summary, Logout
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.customer_login(
  p_mobile_number text,
  p_password text
)
RETURNS TABLE (
  session_token text,
  customer_id uuid,
  full_name text,
  paid_months_count integer,
  pending_months_count integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_mobile text := trim(COALESCE(p_mobile_number, ''));
  v_password text := COALESCE(p_password, '');
  v_now timestamptz := timezone('utc', now());
  v_window interval := interval '15 minutes';
  v_lock_duration interval := interval '15 minutes';
  v_max_attempts integer := 5;
  v_attempt public.customer_login_attempts%ROWTYPE;
  v_next_attempts integer;
  v_next_first_failed_at timestamptz;
  v_next_locked_until timestamptz;
  v_customer public.customers%ROWTYPE;
  v_account public.customer_accounts%ROWTYPE;
  v_password_valid boolean := false;
  v_raw_token text;
  v_token_hash text;
  v_counts record;
BEGIN
  IF v_mobile !~ '^[6-9][0-9]{9}$'
     OR p_password IS NULL
     OR char_length(trim(v_password)) = 0 THEN
    RAISE EXCEPTION 'Invalid mobile number or password.'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.customer_login_attempts (
    mobile_number,
    failed_attempts,
    first_failed_at,
    locked_until
  )
  VALUES (v_mobile, 0, NULL, NULL)
  ON CONFLICT (mobile_number) DO NOTHING;

  SELECT cla.*
    INTO v_attempt
    FROM public.customer_login_attempts cla
   WHERE cla.mobile_number = v_mobile
   FOR UPDATE;

  IF v_attempt.locked_until IS NOT NULL AND v_attempt.locked_until > v_now THEN
    RAISE EXCEPTION 'Too many failed login attempts. Please try again after 15 minutes.'
      USING ERRCODE = '42501';
  END IF;

  IF v_attempt.locked_until IS NOT NULL
     OR v_attempt.first_failed_at IS NULL
     OR v_attempt.first_failed_at <= (v_now - v_window) THEN
    v_attempt.failed_attempts := 0;
    v_attempt.first_failed_at := NULL;
    v_attempt.locked_until := NULL;
  END IF;

  SELECT c.*
    INTO v_customer
    FROM public.customers c
   WHERE c.mobile_number = v_mobile;

  IF FOUND AND v_customer.status = 'active' THEN
    SELECT ca.*
      INTO v_account
      FROM public.customer_accounts ca
     WHERE ca.customer_id = v_customer.id
     FOR UPDATE;

    IF FOUND
       AND v_account.is_enabled
       AND char_length(v_password) >= 6 THEN
      v_password_valid :=
        (v_account.password_hash = extensions.crypt(v_password, v_account.password_hash));
    ELSE
      -- Equalize cost-10 bcrypt work to prevent timing enumeration.
      PERFORM extensions.crypt(v_password, extensions.gen_salt('bf', 10));
    END IF;
  ELSE
    PERFORM extensions.crypt(v_password, extensions.gen_salt('bf', 10));
  END IF;

  IF NOT v_password_valid THEN
    v_next_attempts := v_attempt.failed_attempts + 1;
    v_next_first_failed_at := COALESCE(v_attempt.first_failed_at, v_now);
    IF v_next_attempts >= v_max_attempts THEN
      v_next_locked_until := v_now + v_lock_duration;
    ELSE
      v_next_locked_until := NULL;
    END IF;

    UPDATE public.customer_login_attempts cla
       SET failed_attempts = v_next_attempts,
           first_failed_at = v_next_first_failed_at,
           locked_until = v_next_locked_until
     WHERE cla.mobile_number = v_mobile;

    -- Return zero rows so the failed-attempt state commits (RAISE EXCEPTION
    -- would roll back the counter update in the same transaction).
    RETURN;
  END IF;

  DELETE FROM public.customer_login_attempts cla
   WHERE cla.mobile_number = v_mobile;

  v_raw_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_token_hash := encode(extensions.digest(v_raw_token, 'sha256'), 'hex');

  UPDATE public.customer_accounts ca
     SET session_token_hash = v_token_hash,
         session_expires_at = v_now + interval '7 days',
         last_login_at = v_now
   WHERE ca.id = v_account.id;

  SELECT *
    INTO v_counts
    FROM public._compute_customer_portal_counts(v_customer.id);

  RETURN QUERY
  SELECT
    v_raw_token,
    v_customer.id,
    v_counts.full_name,
    v_counts.paid_months_count,
    v_counts.pending_months_count;
END;
$$;

REVOKE ALL ON FUNCTION public.customer_login(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_login(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.customer_get_dashboard(
  p_session_token text
)
RETURNS TABLE (
  customer_id uuid,
  full_name text,
  paid_months_count integer,
  pending_months_count integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token text := trim(COALESCE(p_session_token, ''));
  v_token_hash text;
  v_account public.customer_accounts%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_counts record;
BEGIN
  IF char_length(v_token) < 32 THEN
    RAISE EXCEPTION 'Session expired. Please sign in again.'
      USING ERRCODE = '42501';
  END IF;

  v_token_hash := encode(extensions.digest(v_token, 'sha256'), 'hex');

  SELECT ca.*
    INTO v_account
    FROM public.customer_accounts ca
   WHERE ca.session_token_hash = v_token_hash
     AND ca.is_enabled = true
     AND ca.session_expires_at IS NOT NULL
     AND ca.session_expires_at > timezone('utc', now());

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session expired. Please sign in again.'
      USING ERRCODE = '42501';
  END IF;

  SELECT c.*
    INTO v_customer
    FROM public.customers c
   WHERE c.id = v_account.customer_id
     AND c.status = 'active';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session expired. Please sign in again.'
      USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_counts
    FROM public._compute_customer_portal_counts(v_customer.id);

  RETURN QUERY
  SELECT
    v_customer.id,
    v_counts.full_name,
    v_counts.paid_months_count,
    v_counts.pending_months_count;
END;
$$;

REVOKE ALL ON FUNCTION public.customer_get_dashboard(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_get_dashboard(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.customer_logout(
  p_session_token text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_token text := trim(COALESCE(p_session_token, ''));
  v_token_hash text;
BEGIN
  IF char_length(v_token) = 0 THEN
    RETURN true;
  END IF;

  v_token_hash := encode(extensions.digest(v_token, 'sha256'), 'hex');

  UPDATE public.customer_accounts ca
     SET session_token_hash = NULL,
         session_expires_at = NULL
   WHERE ca.session_token_hash = v_token_hash;

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.customer_logout(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.customer_logout(text) TO anon, authenticated;

COMMIT;

-- ============================================================================
-- Phase 1 Incremental Migration: Admin Username, Required Phone & Request Guard
-- ============================================================================
-- Target: Existing 8-table Newspaper Management Supabase PostgreSQL database.
-- Safety:
--   - Does NOT recreate existing tables or alter unrelated modules.
--   - Does NOT add a 9th table or any payment gateway logic.
--   - Checks existing rows first and aborts cleanly if a data conflict exists,
--     without deleting or overwriting existing records.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Add username column to public.admin_profiles (nullable initially for check)
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS username text;

-- ----------------------------------------------------------------------------
-- 2. Pre-flight data integrity checks (safe on empty or valid tables)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_missing_username_count integer;
  v_invalid_username_count integer;
  v_duplicate_username text;
  v_missing_phone_count integer;
  v_invalid_phone_count integer;
  v_duplicate_phone text;
  v_duplicate_pending_mobile text;
BEGIN
  SELECT count(*) INTO v_missing_username_count
  FROM public.admin_profiles
  WHERE username IS NULL OR trim(username) = '';

  IF v_missing_username_count > 0 THEN
    RAISE EXCEPTION
      'Migration stopped: % existing row(s) in public.admin_profiles have a NULL or blank username. Add/populate username (3-30 lowercase a-z, 0-9, _) before retrying.',
      v_missing_username_count;
  END IF;

  SELECT count(*) INTO v_invalid_username_count
  FROM public.admin_profiles
  WHERE username <> lower(trim(username))
     OR username !~ '^[a-z0-9_]{3,30}$';

  IF v_invalid_username_count > 0 THEN
    RAISE EXCEPTION
      'Migration stopped: % existing row(s) in public.admin_profiles have an invalid username. Use 3-30 lowercase letters, numbers, or underscores only.',
      v_invalid_username_count;
  END IF;

  SELECT username INTO v_duplicate_username
  FROM public.admin_profiles
  GROUP BY username
  HAVING count(*) > 1
  LIMIT 1;

  IF v_duplicate_username IS NOT NULL THEN
    RAISE EXCEPTION
      'Migration stopped: duplicate username (%) found in public.admin_profiles. Resolve duplicates before applying UNIQUE constraint.',
      v_duplicate_username;
  END IF;

  SELECT count(*) INTO v_missing_phone_count
  FROM public.admin_profiles
  WHERE phone IS NULL OR trim(phone) = '';

  IF v_missing_phone_count > 0 THEN
    RAISE EXCEPTION
      'Migration stopped: % existing row(s) in public.admin_profiles have a NULL or blank phone. Set a valid 10-digit Indian mobile number before applying NOT NULL.',
      v_missing_phone_count;
  END IF;

  SELECT count(*) INTO v_invalid_phone_count
  FROM public.admin_profiles
  WHERE phone !~ '^[6-9][0-9]{9}$';

  IF v_invalid_phone_count > 0 THEN
    RAISE EXCEPTION
      'Migration stopped: % existing row(s) in public.admin_profiles have a phone number not matching ^[6-9][0-9]{9}$. Correct the phone format before retrying.',
      v_invalid_phone_count;
  END IF;

  SELECT phone INTO v_duplicate_phone
  FROM public.admin_profiles
  GROUP BY phone
  HAVING count(*) > 1
  LIMIT 1;

  IF v_duplicate_phone IS NOT NULL THEN
    RAISE EXCEPTION
      'Migration stopped: duplicate phone (%) found in public.admin_profiles. Resolve duplicates before applying UNIQUE constraint.',
      v_duplicate_phone;
  END IF;

  SELECT mobile_number INTO v_duplicate_pending_mobile
  FROM public.customer_registration_requests
  WHERE request_status = 'pending'
  GROUP BY mobile_number
  HAVING count(*) > 1
  LIMIT 1;

  IF v_duplicate_pending_mobile IS NOT NULL THEN
    RAISE EXCEPTION
      'Migration stopped: multiple pending registration requests exist for mobile_number (%). Review/resolve duplicate pending requests before creating the partial unique index.',
      v_duplicate_pending_mobile;
  END IF;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Enforce NOT NULL, UNIQUE and format constraints on admin_profiles.username
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_profiles
  ALTER COLUMN username SET NOT NULL;

ALTER TABLE public.admin_profiles
  ADD CONSTRAINT uq_admin_profiles_username UNIQUE (username);

ALTER TABLE public.admin_profiles
  ADD CONSTRAINT chk_admin_profiles_username_format CHECK (
    username = lower(trim(username))
    AND username ~ '^[a-z0-9_]{3,30}$'
  );

-- ----------------------------------------------------------------------------
-- 4. Enforce NOT NULL, UNIQUE and Indian mobile format on admin_profiles.phone
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_profiles
  ALTER COLUMN phone SET NOT NULL;

ALTER TABLE public.admin_profiles
  ADD CONSTRAINT uq_admin_profiles_phone UNIQUE (phone);

ALTER TABLE public.admin_profiles
  ADD CONSTRAINT chk_admin_profiles_phone_format CHECK (
    phone ~ '^[6-9][0-9]{9}$'
  );

-- ----------------------------------------------------------------------------
-- 5. Enforce at most one pending registration request per mobile_number
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS uq_registration_requests_pending_mobile
  ON public.customer_registration_requests (mobile_number)
  WHERE request_status = 'pending';

COMMIT;

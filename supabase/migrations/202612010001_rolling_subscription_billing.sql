-- ============================================================================
-- Phase 5/6 Incremental Migration: Rolling Monthly Subscription Billing
-- ============================================================================
-- STATUS: PROPOSED ONLY — NOT EXECUTED.
-- Review and run manually in Supabase Dashboard SQL Editor before using the
-- updated Customer Management & Payments rolling-billing build.
--
-- Features & Guarantees:
--   - Initializes singleton public.billing_settings row with amount = 220.00
--     and due_day_of_month = NULL (no arbitrary global due day).
--   - Adds subscription_start_date to public.customers (backfilled safely from
--     joining_date before NOT NULL).
--   - Adds rolling period metadata to public.monthly_payments while supporting
--     legacy_calendar preservation without guessing historical dates.
--   - Updates protect_monthly_payments_immutability() to freeze period & amount.
--   - Updates Customer RPCs to store subscription_start_date, materialize any
--     completed unpaid periods as 'pending' before changing start dates, and
--     prevent backdating into settled/materialized periods.
--   - Adds transactional admin_record_rolling_payment RPC enforcing completed
--     periods only (due_date <= CURRENT_DATE), full-period settlement, and
--     duplicate-payment protection.
--   - Uses SECURITY INVOKER + public.is_admin() + REVOKE ALL FROM PUBLIC, anon.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Least-Privilege Grants for Billing Settings & Payments
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, UPDATE ON TABLE public.billing_settings TO authenticated;
REVOKE DELETE ON TABLE public.billing_settings FROM authenticated;

GRANT SELECT, INSERT, UPDATE ON TABLE public.monthly_payments TO authenticated;
REVOKE DELETE ON TABLE public.monthly_payments FROM authenticated;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. Initialize Global Subscription Rate (₹220) Without Global Due Day
-- ----------------------------------------------------------------------------
ALTER TABLE public.billing_settings
  ALTER COLUMN due_day_of_month DROP NOT NULL;

INSERT INTO public.billing_settings (
  singleton_key,
  monthly_subscription_amount,
  due_day_of_month
)
VALUES (true, 220.00, NULL)
ON CONFLICT (singleton_key) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Add subscription_start_date to public.customers
-- ----------------------------------------------------------------------------
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS subscription_start_date date;

UPDATE public.customers
   SET subscription_start_date = COALESCE(subscription_start_date, joining_date)
 WHERE subscription_start_date IS NULL;

ALTER TABLE public.customers
  ALTER COLUMN subscription_start_date SET NOT NULL,
  ALTER COLUMN subscription_start_date SET DEFAULT CURRENT_DATE;

CREATE INDEX IF NOT EXISTS idx_customers_subscription_start_date
  ON public.customers (subscription_start_date);

-- ----------------------------------------------------------------------------
-- 4. Upgrade public.monthly_payments for Rolling Periods + Legacy Preservation
-- ----------------------------------------------------------------------------
ALTER TABLE public.monthly_payments
  ADD COLUMN IF NOT EXISTS period_type text,
  ADD COLUMN IF NOT EXISTS period_start_date date,
  ADD COLUMN IF NOT EXISTS period_end_date date,
  ADD COLUMN IF NOT EXISTS due_date date;

UPDATE public.monthly_payments
   SET period_type = 'legacy_calendar'
 WHERE period_type IS NULL
   AND period_start_date IS NULL
   AND period_end_date IS NULL
   AND due_date IS NULL;

UPDATE public.monthly_payments
   SET period_type = 'rolling'
 WHERE period_type IS NULL;

ALTER TABLE public.monthly_payments
  ALTER COLUMN period_type SET DEFAULT 'rolling',
  ALTER COLUMN period_type SET NOT NULL;

ALTER TABLE public.monthly_payments
  DROP CONSTRAINT IF EXISTS chk_monthly_payments_period_type,
  ADD CONSTRAINT chk_monthly_payments_period_type
    CHECK (period_type IN ('rolling', 'legacy_calendar'));

ALTER TABLE public.monthly_payments
  DROP CONSTRAINT IF EXISTS chk_monthly_payments_period_integrity,
  ADD CONSTRAINT chk_monthly_payments_period_integrity CHECK (
    (
      period_type = 'legacy_calendar'
      AND period_start_date IS NULL
      AND period_end_date IS NULL
      AND due_date IS NULL
    ) OR (
      period_type = 'rolling'
      AND period_start_date IS NOT NULL
      AND period_end_date IS NOT NULL
      AND due_date IS NOT NULL
      AND period_end_date > period_start_date
      AND due_date >= period_end_date
    )
  );

ALTER TABLE public.monthly_payments
  DROP CONSTRAINT IF EXISTS uq_monthly_payments_customer_period;

CREATE UNIQUE INDEX IF NOT EXISTS uq_monthly_payments_legacy_customer_period
  ON public.monthly_payments (customer_id, billing_year, billing_month)
  WHERE period_type = 'legacy_calendar';

CREATE UNIQUE INDEX IF NOT EXISTS uq_monthly_payments_customer_rolling_period
  ON public.monthly_payments (customer_id, period_start_date, period_end_date)
  WHERE period_type = 'rolling';

CREATE INDEX IF NOT EXISTS idx_monthly_payments_customer_due_date
  ON public.monthly_payments (customer_id, due_date DESC);

-- Freeze rolling period identifiers and amount snapshots alongside paid status
CREATE OR REPLACE FUNCTION public.protect_monthly_payments_immutability()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'paid' THEN
    RAISE EXCEPTION 'Historical paid payment records are immutable and cannot be modified.';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.billing_year IS DISTINCT FROM OLD.billing_year
     OR NEW.billing_month IS DISTINCT FROM OLD.billing_month
     OR NEW.period_type IS DISTINCT FROM OLD.period_type
     OR NEW.period_start_date IS DISTINCT FROM OLD.period_start_date
     OR NEW.period_end_date IS DISTINCT FROM OLD.period_end_date
     OR NEW.due_date IS DISTINCT FROM OLD.due_date
     OR NEW.amount IS DISTINCT FROM OLD.amount THEN
    RAISE EXCEPTION 'Payment identity, customer_id, billing period, and amount snapshot cannot be changed on existing records.';
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Replace Customer RPCs with Rolling subscription_start_date Support
--    (Drop 202611300001 signatures explicitly because return columns change)
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.admin_create_customer(text, text, text, text, text, date, uuid);
DROP FUNCTION IF EXISTS public.admin_update_customer(uuid, text, text, text, text, text, date, uuid);
DROP FUNCTION IF EXISTS public.admin_approve_registration_request(uuid, uuid, date);

CREATE FUNCTION public.admin_create_customer(
  p_full_name text,
  p_mobile_number text,
  p_house_number text,
  p_street_name text,
  p_area text,
  p_joining_date date,
  p_subscription_start_date date,
  p_delivery_boy_id uuid
)
RETURNS TABLE (
  id uuid,
  full_name text,
  mobile_number text,
  house_number text,
  street_name text,
  area text,
  joining_date date,
  subscription_start_date date,
  status text,
  newspapers_count smallint,
  delivery_boy_id uuid
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_customer public.customers%ROWTYPE;
  v_route_id uuid;
  v_effective_start_date date;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin privileges required.'
      USING ERRCODE = '42501';
  END IF;

  IF p_delivery_boy_id IS NULL THEN
    RAISE EXCEPTION 'A delivery boy assignment is required.'
      USING ERRCODE = '23502';
  END IF;

  v_effective_start_date := COALESCE(p_subscription_start_date, p_joining_date, CURRENT_DATE);

  IF NOT EXISTS (
    SELECT 1
      FROM public.delivery_boys db
     WHERE db.id = p_delivery_boy_id
       AND db.is_active = true
  ) THEN
    RAISE EXCEPTION 'Selected delivery boy does not exist or is inactive.'
      USING ERRCODE = '23503';
  END IF;

  SELECT dr.id
    INTO v_route_id
    FROM public.delivery_routes dr
   WHERE dr.delivery_boy_id = p_delivery_boy_id
     AND dr.is_active = true
   ORDER BY dr.route_name ASC
   LIMIT 1;

  INSERT INTO public.customers (
    full_name,
    mobile_number,
    house_number,
    street_name,
    area,
    joining_date,
    subscription_start_date,
    status,
    newspapers_count
  )
  VALUES (
    trim(p_full_name),
    trim(p_mobile_number),
    trim(p_house_number),
    trim(p_street_name),
    trim(p_area),
    COALESCE(p_joining_date, v_effective_start_date),
    v_effective_start_date,
    'active',
    1
  )
  RETURNING * INTO v_customer;

  INSERT INTO public.customer_route_assignments (
    customer_id,
    delivery_boy_id,
    delivery_route_id
  )
  VALUES (
    v_customer.id,
    p_delivery_boy_id,
    v_route_id
  );

  RETURN QUERY
  SELECT
    v_customer.id,
    v_customer.full_name,
    v_customer.mobile_number,
    v_customer.house_number,
    v_customer.street_name,
    v_customer.area,
    v_customer.joining_date,
    v_customer.subscription_start_date,
    v_customer.status,
    v_customer.newspapers_count,
    p_delivery_boy_id;
END;
$$;

CREATE FUNCTION public.admin_update_customer(
  p_customer_id uuid,
  p_full_name text,
  p_mobile_number text,
  p_house_number text,
  p_street_name text,
  p_area text,
  p_joining_date date,
  p_subscription_start_date date,
  p_delivery_boy_id uuid
)
RETURNS TABLE (
  id uuid,
  full_name text,
  mobile_number text,
  house_number text,
  street_name text,
  area text,
  joining_date date,
  subscription_start_date date,
  status text,
  newspapers_count smallint,
  delivery_boy_id uuid
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_existing_customer public.customers%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_existing_assignment public.customer_route_assignments%ROWTYPE;
  v_has_assignment boolean := false;
  v_route_id uuid;
  v_monthly_amount numeric(10, 2);
  v_cycle integer := 1;
  v_p_start date;
  v_p_end date;
  v_max_recorded_end date;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin privileges required.'
      USING ERRCODE = '42501';
  END IF;

  IF p_delivery_boy_id IS NULL THEN
    RAISE EXCEPTION 'A delivery boy assignment is required.'
      USING ERRCODE = '23502';
  END IF;

  IF p_subscription_start_date IS NULL THEN
    RAISE EXCEPTION 'Subscription start date is required.'
      USING ERRCODE = '23502';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM public.delivery_boys db
     WHERE db.id = p_delivery_boy_id
       AND db.is_active = true
  ) THEN
    RAISE EXCEPTION 'Selected delivery boy does not exist or is inactive.'
      USING ERRCODE = '23503';
  END IF;

  SELECT *
    INTO v_existing_customer
    FROM public.customers c
   WHERE c.id = p_customer_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer record not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF p_subscription_start_date IS DISTINCT FROM v_existing_customer.subscription_start_date THEN
    PERFORM 1
      FROM public.monthly_payments mp
     WHERE mp.customer_id = p_customer_id
       FOR UPDATE;

    -- Materialize completed unpaid periods from the previous start date before
    -- updating the cycle start so outstanding dues are never silently erased.
    IF v_existing_customer.status = 'active' THEN
      SELECT bs.monthly_subscription_amount
        INTO v_monthly_amount
        FROM public.billing_settings bs
       ORDER BY bs.created_at ASC
       LIMIT 1;

      IF v_monthly_amount IS NULL OR v_monthly_amount <= 0 THEN
        RAISE EXCEPTION 'Billing settings monthly subscription amount is not configured.'
          USING ERRCODE = 'P0001';
      END IF;

      LOOP
        v_p_start := (
          v_existing_customer.subscription_start_date +
          make_interval(months => v_cycle - 1)
        )::date;
        v_p_end := (
          v_existing_customer.subscription_start_date +
          make_interval(months => v_cycle)
        )::date;

        EXIT WHEN v_p_end > CURRENT_DATE;

        INSERT INTO public.monthly_payments (
          customer_id,
          billing_year,
          billing_month,
          period_type,
          period_start_date,
          period_end_date,
          due_date,
          amount,
          status,
          method,
          payment_date,
          recorded_by_admin_id
        )
        VALUES (
          p_customer_id,
          EXTRACT(YEAR FROM v_p_end)::smallint,
          EXTRACT(MONTH FROM v_p_end)::smallint,
          'rolling',
          v_p_start,
          v_p_end,
          v_p_end,
          v_monthly_amount,
          'pending',
          NULL,
          NULL,
          NULL
        )
        ON CONFLICT (customer_id, period_start_date, period_end_date)
        WHERE period_type = 'rolling'
        DO NOTHING;

        v_cycle := v_cycle + 1;
        IF v_cycle > 1200 THEN
          RAISE EXCEPTION 'Subscription cycle span exceeds safety limit.'
            USING ERRCODE = 'P0001';
        END IF;
      END LOOP;
    END IF;

    SELECT max(mp.period_end_date)
      INTO v_max_recorded_end
      FROM public.monthly_payments mp
     WHERE mp.customer_id = p_customer_id
       AND mp.period_type = 'rolling';

    IF v_max_recorded_end IS NOT NULL
       AND p_subscription_start_date < v_max_recorded_end THEN
      RAISE EXCEPTION
        'Subscription start date (%) cannot be earlier than the latest completed or paid period end (%).',
        p_subscription_start_date,
        v_max_recorded_end
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.customers c
     SET full_name = trim(p_full_name),
         mobile_number = trim(p_mobile_number),
         house_number = trim(p_house_number),
         street_name = trim(p_street_name),
         area = trim(p_area),
         joining_date = p_joining_date,
         subscription_start_date = p_subscription_start_date
   WHERE c.id = p_customer_id
   RETURNING * INTO v_customer;

  SELECT *
    INTO v_existing_assignment
    FROM public.customer_route_assignments cra
   WHERE cra.customer_id = p_customer_id
   FOR UPDATE;

  v_has_assignment := FOUND;

  IF NOT v_has_assignment THEN
    SELECT dr.id
      INTO v_route_id
      FROM public.delivery_routes dr
     WHERE dr.delivery_boy_id = p_delivery_boy_id
       AND dr.is_active = true
     ORDER BY dr.route_name ASC
     LIMIT 1;

    INSERT INTO public.customer_route_assignments (
      customer_id,
      delivery_boy_id,
      delivery_route_id,
      assigned_at
    )
    VALUES (
      p_customer_id,
      p_delivery_boy_id,
      v_route_id,
      timezone('utc', now())
    );
  ELSIF v_existing_assignment.delivery_boy_id IS DISTINCT FROM p_delivery_boy_id THEN
    SELECT dr.id
      INTO v_route_id
      FROM public.delivery_routes dr
     WHERE dr.delivery_boy_id = p_delivery_boy_id
       AND dr.is_active = true
     ORDER BY dr.route_name ASC
     LIMIT 1;

    UPDATE public.customer_route_assignments cra
       SET delivery_boy_id = p_delivery_boy_id,
           delivery_route_id = v_route_id,
           assigned_at = timezone('utc', now())
     WHERE cra.customer_id = p_customer_id;
  END IF;

  RETURN QUERY
  SELECT
    v_customer.id,
    v_customer.full_name,
    v_customer.mobile_number,
    v_customer.house_number,
    v_customer.street_name,
    v_customer.area,
    v_customer.joining_date,
    v_customer.subscription_start_date,
    v_customer.status,
    v_customer.newspapers_count,
    p_delivery_boy_id;
END;
$$;

CREATE FUNCTION public.admin_approve_registration_request(
  p_request_id uuid,
  p_delivery_boy_id uuid,
  p_joining_date date DEFAULT CURRENT_DATE,
  p_subscription_start_date date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  id uuid,
  full_name text,
  mobile_number text,
  house_number text,
  street_name text,
  area text,
  joining_date date,
  subscription_start_date date,
  status text,
  newspapers_count smallint,
  delivery_boy_id uuid
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid;
  v_request public.customer_registration_requests%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_route_id uuid;
  v_effective_joining date;
  v_effective_start date;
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

  IF p_delivery_boy_id IS NULL THEN
    RAISE EXCEPTION 'A delivery boy assignment is required.'
      USING ERRCODE = '23502';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM public.delivery_boys db
     WHERE db.id = p_delivery_boy_id
       AND db.is_active = true
  ) THEN
    RAISE EXCEPTION 'Selected delivery boy does not exist or is inactive.'
      USING ERRCODE = '23503';
  END IF;

  SELECT *
    INTO v_request
    FROM public.customer_registration_requests r
   WHERE r.id = p_request_id
     AND r.request_status = 'pending'
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pending registration request not found or already reviewed.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT dr.id
    INTO v_route_id
    FROM public.delivery_routes dr
   WHERE dr.delivery_boy_id = p_delivery_boy_id
     AND dr.is_active = true
   ORDER BY dr.route_name ASC
   LIMIT 1;

  v_effective_joining := COALESCE(p_joining_date, CURRENT_DATE);
  v_effective_start := COALESCE(p_subscription_start_date, v_effective_joining);

  INSERT INTO public.customers (
    full_name,
    mobile_number,
    house_number,
    street_name,
    area,
    joining_date,
    subscription_start_date,
    status,
    newspapers_count
  )
  VALUES (
    v_request.full_name,
    v_request.mobile_number,
    v_request.house_number,
    v_request.street_name,
    v_request.area,
    v_effective_joining,
    v_effective_start,
    'active',
    1
  )
  RETURNING * INTO v_customer;

  INSERT INTO public.customer_route_assignments (
    customer_id,
    delivery_boy_id,
    delivery_route_id
  )
  VALUES (
    v_customer.id,
    p_delivery_boy_id,
    v_route_id
  );

  UPDATE public.customer_registration_requests r
     SET request_status = 'approved',
         reviewed_by_admin_id = v_admin_id,
         reviewed_at = timezone('utc', now()),
         approved_customer_id = v_customer.id
   WHERE r.id = p_request_id;

  RETURN QUERY
  SELECT
    v_customer.id,
    v_customer.full_name,
    v_customer.mobile_number,
    v_customer.house_number,
    v_customer.street_name,
    v_customer.area,
    v_customer.joining_date,
    v_customer.subscription_start_date,
    v_customer.status,
    v_customer.newspapers_count,
    p_delivery_boy_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. Transactional RPC: Record One Full Completed Rolling Billing Period
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_record_rolling_payment(
  p_customer_id uuid,
  p_period_start_date date,
  p_period_end_date date,
  p_due_date date,
  p_method text,
  p_payment_date date
)
RETURNS TABLE (
  id uuid,
  customer_id uuid,
  billing_year smallint,
  billing_month smallint,
  billing_key text,
  period_type text,
  period_start_date date,
  period_end_date date,
  due_date date,
  amount numeric,
  status text,
  method text,
  payment_date date,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid;
  v_customer public.customers%ROWTYPE;
  v_existing public.monthly_payments%ROWTYPE;
  v_payment public.monthly_payments%ROWTYPE;
  v_monthly_amount numeric(10, 2);
  v_cycle integer := 1;
  v_calc_start date;
  v_calc_end date;
  v_valid_cycle boolean := false;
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

  IF p_customer_id IS NULL
     OR p_period_start_date IS NULL
     OR p_period_end_date IS NULL
     OR p_due_date IS NULL
     OR p_payment_date IS NULL THEN
    RAISE EXCEPTION 'Customer, billing period dates, and payment date are required.'
      USING ERRCODE = '23502';
  END IF;

  IF p_method NOT IN ('cash', 'upi') THEN
    RAISE EXCEPTION 'Payment method must be cash or upi.'
      USING ERRCODE = '23514';
  END IF;

  IF p_period_end_date <= p_period_start_date OR p_due_date < p_period_end_date THEN
    RAISE EXCEPTION 'Invalid rolling billing period date boundaries.'
      USING ERRCODE = '23514';
  END IF;

  IF p_due_date > CURRENT_DATE OR p_period_end_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'Cannot record payment before the full subscription period is completed.'
      USING ERRCODE = 'P0001';
  END IF;

  IF p_payment_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'Payment date (%) cannot be in the future.',
      p_payment_date
      USING ERRCODE = 'P0001';
  END IF;

  IF p_payment_date < p_period_end_date THEN
    RAISE EXCEPTION 'Payment date (%) cannot be earlier than the completed period end date (%).',
      p_payment_date,
      p_period_end_date
      USING ERRCODE = 'P0001';
  END IF;

  SELECT *
    INTO v_customer
    FROM public.customers c
   WHERE c.id = p_customer_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer record not found.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT *
    INTO v_existing
    FROM public.monthly_payments mp
   WHERE mp.customer_id = p_customer_id
     AND mp.period_type = 'rolling'
     AND mp.period_start_date = p_period_start_date
     AND mp.period_end_date = p_period_end_date
   FOR UPDATE;

  IF FOUND THEN
    IF v_existing.status = 'paid' THEN
      RAISE EXCEPTION 'Payment is already recorded for this billing period.'
        USING ERRCODE = '23505';
    END IF;

    IF p_due_date IS DISTINCT FROM v_existing.due_date THEN
      RAISE EXCEPTION 'Submitted due date (%) does not match pending billing record due date (%).',
        p_due_date,
        v_existing.due_date
        USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.monthly_payments mp
       SET status = 'paid',
           method = p_method,
           payment_date = p_payment_date,
           recorded_by_admin_id = v_admin_id
     WHERE mp.id = v_existing.id
     RETURNING * INTO v_payment;
  ELSE
    IF v_customer.status <> 'active' THEN
      RAISE EXCEPTION 'Cannot generate a new billing charge for an inactive customer.'
        USING ERRCODE = 'P0001';
    END IF;

    LOOP
      v_calc_start := (
        v_customer.subscription_start_date +
        make_interval(months => v_cycle - 1)
      )::date;
      v_calc_end := (
        v_customer.subscription_start_date +
        make_interval(months => v_cycle)
      )::date;

      IF v_calc_start = p_period_start_date
         AND v_calc_end = p_period_end_date
         AND p_due_date = v_calc_end THEN
        v_valid_cycle := true;
        EXIT;
      END IF;

      EXIT WHEN v_calc_end > p_period_end_date;

      v_cycle := v_cycle + 1;
      IF v_cycle > 1200 THEN
        EXIT;
      END IF;
    END LOOP;

    IF NOT v_valid_cycle THEN
      RAISE EXCEPTION 'Selected billing period does not match customer rolling subscription cycle.'
        USING ERRCODE = 'P0001';
    END IF;

    SELECT bs.monthly_subscription_amount
      INTO v_monthly_amount
      FROM public.billing_settings bs
     ORDER BY bs.created_at ASC
     LIMIT 1;

    IF v_monthly_amount IS NULL OR v_monthly_amount <= 0 THEN
      RAISE EXCEPTION 'Billing settings monthly subscription amount is not configured.'
        USING ERRCODE = 'P0001';
    END IF;

    INSERT INTO public.monthly_payments (
      customer_id,
      billing_year,
      billing_month,
      period_type,
      period_start_date,
      period_end_date,
      due_date,
      amount,
      status,
      method,
      payment_date,
      recorded_by_admin_id
    )
    VALUES (
      p_customer_id,
      EXTRACT(YEAR FROM p_due_date)::smallint,
      EXTRACT(MONTH FROM p_due_date)::smallint,
      'rolling',
      p_period_start_date,
      p_period_end_date,
      p_due_date,
      v_monthly_amount,
      'paid',
      p_method,
      p_payment_date,
      v_admin_id
    )
    RETURNING * INTO v_payment;
  END IF;

  RETURN QUERY
  SELECT
    v_payment.id,
    v_payment.customer_id,
    v_payment.billing_year,
    v_payment.billing_month,
    v_payment.billing_key,
    v_payment.period_type,
    v_payment.period_start_date,
    v_payment.period_end_date,
    v_payment.due_date,
    v_payment.amount,
    v_payment.status,
    v_payment.method,
    v_payment.payment_date,
    v_payment.created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_customer(text, text, text, text, text, date, date, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_customer(text, text, text, text, text, date, date, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_customer(uuid, text, text, text, text, text, date, date, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_customer(uuid, text, text, text, text, text, date, date, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_approve_registration_request(uuid, uuid, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_approve_registration_request(uuid, uuid, date, date) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_record_rolling_payment(uuid, date, date, date, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_record_rolling_payment(uuid, date, date, date, text, date) TO authenticated;

COMMIT;

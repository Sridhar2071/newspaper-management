-- ============================================================================
-- Phase 5 Incremental Migration: Transactional Customer Management RPCs
-- ============================================================================
-- STATUS: PROPOSED ONLY — NOT EXECUTED.
-- Review and run manually in Supabase Dashboard SQL Editor before using
-- Add Customer, Edit Customer, or Approve Registration Request against live DB.
--
-- Security & Integrity Guarantees:
--   - Uses SECURITY INVOKER so existing RLS policies remain enforced.
--   - Explicit public.is_admin() guard + REVOKE ALL FROM PUBLIC, anon.
--   - Explicitly verifies p_delivery_boy_id exists and is active in delivery_boys.
--   - Repairs missing customer_route_assignments rows on update while preserving
--     existing route and assigned_at when the delivery boy is unchanged.
--   - Single PostgreSQL transaction per multi-table write (no orphan records).
--   - Preserves existing tables, columns, triggers, and RLS policies.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Atomically create a customer and its initial delivery boy assignment
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_create_customer(
  p_full_name text,
  p_mobile_number text,
  p_house_number text,
  p_street_name text,
  p_area text,
  p_joining_date date,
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
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin privileges required.'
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
    status,
    newspapers_count
  )
  VALUES (
    trim(p_full_name),
    trim(p_mobile_number),
    trim(p_house_number),
    trim(p_street_name),
    trim(p_area),
    p_joining_date,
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
    v_customer.status,
    v_customer.newspapers_count,
    p_delivery_boy_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Atomically update customer profile and preserve or repair assignment
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_update_customer(
  p_customer_id uuid,
  p_full_name text,
  p_mobile_number text,
  p_house_number text,
  p_street_name text,
  p_area text,
  p_joining_date date,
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
  v_existing_assignment public.customer_route_assignments%ROWTYPE;
  v_has_assignment boolean := false;
  v_route_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin privileges required.'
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

  UPDATE public.customers c
     SET full_name = trim(p_full_name),
         mobile_number = trim(p_mobile_number),
         house_number = trim(p_house_number),
         street_name = trim(p_street_name),
         area = trim(p_area),
         joining_date = p_joining_date
   WHERE c.id = p_customer_id
   RETURNING * INTO v_customer;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer record not found.'
      USING ERRCODE = 'P0002';
  END IF;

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
    v_customer.status,
    v_customer.newspapers_count,
    p_delivery_boy_id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. Atomically approve a pending registration request -> customer + assignment
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_approve_registration_request(
  p_request_id uuid,
  p_delivery_boy_id uuid,
  p_joining_date date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  id uuid,
  full_name text,
  mobile_number text,
  house_number text,
  street_name text,
  area text,
  joining_date date,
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

  INSERT INTO public.customers (
    full_name,
    mobile_number,
    house_number,
    street_name,
    area,
    joining_date,
    status,
    newspapers_count
  )
  VALUES (
    v_request.full_name,
    v_request.mobile_number,
    v_request.house_number,
    v_request.street_name,
    v_request.area,
    COALESCE(p_joining_date, CURRENT_DATE),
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
    v_customer.status,
    v_customer.newspapers_count,
    p_delivery_boy_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_customer(text, text, text, text, text, date, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_customer(text, text, text, text, text, date, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_update_customer(uuid, text, text, text, text, text, date, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_customer(uuid, text, text, text, text, text, date, uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_approve_registration_request(uuid, uuid, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_approve_registration_request(uuid, uuid, date) TO authenticated;

COMMIT;

-- ============================================================================
-- Phase 5 Incremental Migration: Delivery Boy Management Permissions & RPC
-- ============================================================================
-- STATUS: PROPOSED ONLY — NOT EXECUTED.
-- Review and run manually in Supabase Dashboard SQL Editor before using
-- Add, Edit, or Activate/Deactivate Delivery Boy against live DB.
--
-- Security & Integrity Guarantees:
--   - Uses SECURITY INVOKER so existing Admin-only RLS policies remain enforced.
--   - Explicit public.is_admin() guard + REVOKE ALL FROM PUBLIC, anon.
--   - Revokes DELETE on public.delivery_boys from authenticated (deactivation
--     is enforced instead of hard deletion to protect assignments/history).
--   - Atomically prevents deactivating a delivery boy while active customers
--     are assigned to them (FOR UPDATE row lock prevents race conditions).
--   - Safe and idempotent; leaves supabase/schema.sql untouched.
-- ============================================================================

BEGIN;

GRANT USAGE ON SCHEMA public TO authenticated;

-- Delivery Boy Management requires read, insert, and update (never DELETE)
GRANT SELECT, INSERT, UPDATE ON TABLE public.delivery_boys TO authenticated;
REVOKE DELETE ON TABLE public.delivery_boys FROM authenticated;

-- Assignment lookup privileges needed for active-customer deactivation check
GRANT SELECT ON TABLE public.customer_route_assignments TO authenticated;
GRANT SELECT ON TABLE public.customers TO authenticated;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ----------------------------------------------------------------------------
-- Atomically activate or deactivate a delivery boy
-- Blocks deactivation if any active customer is currently assigned to them.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_delivery_boy_status(
  p_delivery_boy_id uuid,
  p_is_active boolean
)
RETURNS TABLE (
  id uuid,
  name text,
  phone text,
  is_active boolean
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_boy public.delivery_boys%ROWTYPE;
  v_active_customer_count integer := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Access denied: Admin privileges required.'
      USING ERRCODE = '42501';
  END IF;

  IF p_delivery_boy_id IS NULL THEN
    RAISE EXCEPTION 'Delivery boy identifier is required.'
      USING ERRCODE = '23502';
  END IF;

  IF p_is_active IS NULL THEN
    RAISE EXCEPTION 'Target active status is required.'
      USING ERRCODE = '23502';
  END IF;

  SELECT *
    INTO v_boy
    FROM public.delivery_boys db
   WHERE db.id = p_delivery_boy_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Delivery boy record not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT p_is_active THEN
    SELECT count(*)
      INTO v_active_customer_count
      FROM public.customer_route_assignments cra
      JOIN public.customers c ON c.id = cra.customer_id
     WHERE cra.delivery_boy_id = p_delivery_boy_id
       AND c.status = 'active';

    IF v_active_customer_count > 0 THEN
      RAISE EXCEPTION
        'Cannot deactivate delivery boy while % active customer(s) are assigned. Reassign active customers first.',
        v_active_customer_count
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  UPDATE public.delivery_boys db
     SET is_active = p_is_active
   WHERE db.id = p_delivery_boy_id
   RETURNING * INTO v_boy;

  RETURN QUERY
  SELECT
    v_boy.id,
    v_boy.name,
    v_boy.phone,
    v_boy.is_active;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_delivery_boy_status(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_delivery_boy_status(uuid, boolean) TO authenticated;

COMMIT;

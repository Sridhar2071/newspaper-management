-- ============================================================================
-- Incremental Migration: Delivery Assignment, Reactivation & Session Hardening
-- ============================================================================
-- STATUS: PROPOSED ONLY — DO NOT EXECUTE WITHOUT EXPLICIT APPROVAL.
-- Target: Newspaper Management Supabase PostgreSQL database after
--         202612010001, 202612010002, and 202612010003.
--
-- Concurrency & Lock Hierarchy (Deadlock-Free DAG: customers -> cra -> delivery_boys):
--   - Customer reactivation (customers BEFORE UPDATE) locks:
--       customers (FOR UPDATE) -> customer_route_assignments (FOR SHARE)
--       -> delivery_boys (FOR SHARE).
--     Splitting cra and delivery_boys locks into two separate PL/pgSQL
--     statements ensures cra.delivery_boy_id is pinned FOR SHARE before
--     checking delivery_boys.is_active = true under a fresh READ COMMITTED
--     snapshot (no joined-table EvalPlanQual blind spots or write skew).
--   - Assignment writes (customer_route_assignments BEFORE INSERT/UPDATE) lock:
--       cra (FOR UPDATE) -> delivery_boys (FOR SHARE).
--   - Delivery boy deactivation (delivery_boys BEFORE UPDATE / RPC) locks:
--       delivery_boys (FOR UPDATE) FIRST, waits for any concurrent FOR SHARE
--       holders on delivery_boys to commit, and THEN runs count(*) in a fresh
--       READ COMMITTED statement snapshot without acquiring upward row locks.
--
-- Note: Assumes PostgreSQL's default READ COMMITTED isolation level (standard
--       for Supabase PostgREST RPC and table requests).
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Delivery Assignment Integrity: require active delivery boy on write
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_active_delivery_boy_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NEW.delivery_boy_id IS NULL THEN
    RAISE EXCEPTION 'A delivery boy assignment is required.'
      USING ERRCODE = '23502';
  END IF;

  PERFORM 1
    FROM public.delivery_boys db
   WHERE db.id = NEW.delivery_boy_id
     AND db.is_active = true
     FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Selected delivery boy does not exist or is inactive.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_customer_route_assignments_require_active_boy
  ON public.customer_route_assignments;
CREATE TRIGGER trg_customer_route_assignments_require_active_boy
  BEFORE INSERT OR UPDATE ON public.customer_route_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_active_delivery_boy_assignment();

-- Guard direct table updates to delivery_boys.is_active = false as well as RPCs
CREATE OR REPLACE FUNCTION public.prevent_deactivating_boy_with_active_customers()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_active_customer_count integer := 0;
BEGIN
  IF OLD.is_active = true AND NEW.is_active = false THEN
    SELECT count(*)::integer
      INTO v_active_customer_count
      FROM public.customer_route_assignments cra
      JOIN public.customers c ON c.id = cra.customer_id
     WHERE cra.delivery_boy_id = NEW.id
       AND c.status = 'active';

    IF v_active_customer_count > 0 THEN
      RAISE EXCEPTION
        'Cannot deactivate delivery boy while % active customer(s) are assigned. Reassign active customers first.',
        v_active_customer_count
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_delivery_boys_prevent_active_deactivation
  ON public.delivery_boys;
CREATE TRIGGER trg_delivery_boys_prevent_active_deactivation
  BEFORE UPDATE OF is_active ON public.delivery_boys
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_deactivating_boy_with_active_customers();

-- ----------------------------------------------------------------------------
-- 2. Customer Reactivation Integrity: pin assignment FOR SHARE, then boy FOR SHARE
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_active_boy_on_customer_reactivation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_delivery_boy_id uuid;
BEGIN
  IF NEW.status = 'active' AND OLD.status IS DISTINCT FROM 'active' THEN
    SELECT cra.delivery_boy_id
      INTO v_delivery_boy_id
      FROM public.customer_route_assignments cra
     WHERE cra.customer_id = NEW.id
     FOR SHARE;

    IF NOT FOUND OR v_delivery_boy_id IS NULL THEN
      RAISE EXCEPTION
        'Assigned delivery boy is inactive or missing. Reassign an active delivery boy before reactivating this customer.'
        USING ERRCODE = 'P0001';
    END IF;

    PERFORM 1
      FROM public.delivery_boys db
     WHERE db.id = v_delivery_boy_id
       AND db.is_active = true
       FOR SHARE;

    IF NOT FOUND THEN
      RAISE EXCEPTION
        'Assigned delivery boy is inactive or missing. Reassign an active delivery boy before reactivating this customer.'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_customers_require_active_boy_on_reactivate
  ON public.customers;
CREATE TRIGGER trg_customers_require_active_boy_on_reactivate
  BEFORE UPDATE OF status ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_active_boy_on_customer_reactivation();

-- ----------------------------------------------------------------------------
-- 3. Customer Session Invalidation on Active -> Inactive Status Transition
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.invalidate_customer_session_on_deactivation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.status = 'active' AND NEW.status IS DISTINCT FROM 'active' THEN
    UPDATE public.customer_accounts ca
       SET session_token_hash = NULL,
           session_expires_at = NULL
     WHERE ca.customer_id = NEW.id
       AND (
         ca.session_token_hash IS NOT NULL
         OR ca.session_expires_at IS NOT NULL
       );
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.invalidate_customer_session_on_deactivation()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_customers_invalidate_portal_session
  ON public.customers;
CREATE TRIGGER trg_customers_invalidate_portal_session
  AFTER UPDATE OF status ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.invalidate_customer_session_on_deactivation();

COMMIT;

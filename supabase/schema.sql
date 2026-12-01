-- ============================================================================
-- Newspaper Management Mobile Application - Supabase PostgreSQL Schema
-- ============================================================================
-- Notes:
-- - Admin-only application: authentication is handled by Supabase Auth
--   (auth.users) linked to public.admin_profiles. No passwords or OTP codes
--   are stored in public tables.
-- - Delivery boys are managed strictly as admin-owned records and have NO
--   login accounts or auth roles.
-- - Historical payment amounts are stored as immutable snapshots on
--   public.monthly_payments so changing billing_settings never alters past
--   payment records.
-- - Row Level Security (RLS) is enabled on every table with admin-only access.
-- - Built-in gen_random_uuid() (PostgreSQL 13+) is used for UUID primary keys.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Shared trigger function for automatic updated_at maintenance
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Admin Profile (Enforced single-Admin row via singleton_key)
-- ----------------------------------------------------------------------------
CREATE TABLE public.admin_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton_key = true),
  auth_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  agency_name text NOT NULL DEFAULT 'Newspaper Management' CHECK (char_length(trim(agency_name)) >= 2),
  role_label text NOT NULL DEFAULT 'Agency Admin',
  phone text,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE OR REPLACE FUNCTION public.protect_admin_profile_identity()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.singleton_key IS DISTINCT FROM OLD.singleton_key
     OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id THEN
    RAISE EXCEPTION 'Admin identity fields (id, singleton_key, auth_user_id) cannot be modified.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_admin_profiles_protect_identity
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_admin_profile_identity();

CREATE TRIGGER trg_admin_profiles_updated_at
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Helper used by RLS policies to verify the authenticated user is the registered Admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.admin_profiles
      WHERE auth_user_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ----------------------------------------------------------------------------
-- 2. Delivery Boys (Managed records only — NO auth users or login roles)
-- ----------------------------------------------------------------------------
CREATE TABLE public.delivery_boys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  phone text NOT NULL UNIQUE CHECK (phone ~ '^[6-9][0-9]{9}$'),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_delivery_boys_is_active
  ON public.delivery_boys (is_active);

CREATE TRIGGER trg_delivery_boys_updated_at
  BEFORE UPDATE ON public.delivery_boys
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Delivery Routes
-- ----------------------------------------------------------------------------
CREATE TABLE public.delivery_routes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_name text NOT NULL UNIQUE CHECK (char_length(trim(route_name)) >= 2),
  area_summary text,
  delivery_boy_id uuid REFERENCES public.delivery_boys(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_delivery_routes_delivery_boy_id
  ON public.delivery_routes (delivery_boy_id);

CREATE TRIGGER trg_delivery_routes_updated_at
  BEFORE UPDATE ON public.delivery_routes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Customers
-- ----------------------------------------------------------------------------
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  mobile_number text NOT NULL UNIQUE CHECK (mobile_number ~ '^[6-9][0-9]{9}$'),
  house_number text NOT NULL CHECK (char_length(trim(house_number)) >= 1),
  street_name text NOT NULL CHECK (char_length(trim(street_name)) >= 1),
  area text NOT NULL CHECK (char_length(trim(area)) >= 1),
  joining_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  newspapers_count smallint NOT NULL DEFAULT 1 CHECK (newspapers_count = 1),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_customers_status
  ON public.customers (status);

CREATE INDEX idx_customers_area
  ON public.customers (area);

CREATE INDEX idx_customers_full_name
  ON public.customers (full_name);

CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Customer Route & Delivery Boy Assignments
--    Enforces one active assignment record per customer (UNIQUE customer_id).
-- ----------------------------------------------------------------------------
CREATE TABLE public.customer_route_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL UNIQUE REFERENCES public.customers(id) ON DELETE CASCADE,
  delivery_boy_id uuid NOT NULL REFERENCES public.delivery_boys(id) ON DELETE RESTRICT,
  delivery_route_id uuid REFERENCES public.delivery_routes(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_customer_route_assignments_delivery_boy_id
  ON public.customer_route_assignments (delivery_boy_id);

CREATE INDEX idx_customer_route_assignments_delivery_route_id
  ON public.customer_route_assignments (delivery_route_id);

CREATE TRIGGER trg_customer_route_assignments_updated_at
  BEFORE UPDATE ON public.customer_route_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Ensure an assigned delivery_route_id always belongs to the same delivery_boy_id
CREATE OR REPLACE FUNCTION public.validate_customer_route_assignment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.delivery_route_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.delivery_routes
      WHERE id = NEW.delivery_route_id
        AND delivery_boy_id = NEW.delivery_boy_id
    ) THEN
      RAISE EXCEPTION 'Assigned delivery route (%) does not belong to delivery boy (%).',
        NEW.delivery_route_id, NEW.delivery_boy_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_customer_route_assignments_validate_route
  BEFORE INSERT OR UPDATE ON public.customer_route_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_customer_route_assignment();

CREATE OR REPLACE FUNCTION public.prevent_mismatched_route_boy_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.delivery_boy_id IS DISTINCT FROM OLD.delivery_boy_id THEN
    IF EXISTS (
      SELECT 1
      FROM public.customer_route_assignments
      WHERE delivery_route_id = OLD.id
        AND (NEW.delivery_boy_id IS NULL OR delivery_boy_id <> NEW.delivery_boy_id)
    ) THEN
      RAISE EXCEPTION 'Reassign customer route assignments before changing the delivery boy for route (%).',
        OLD.id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_delivery_routes_validate_boy_change
  BEFORE UPDATE OF delivery_boy_id ON public.delivery_routes
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_mismatched_route_boy_change();

-- ----------------------------------------------------------------------------
-- 6. Customer Registration Requests (Pending Admin Approval)
-- ----------------------------------------------------------------------------
CREATE TABLE public.customer_registration_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  mobile_number text NOT NULL CHECK (mobile_number ~ '^[6-9][0-9]{9}$'),
  house_number text NOT NULL CHECK (char_length(trim(house_number)) >= 1),
  street_name text NOT NULL CHECK (char_length(trim(street_name)) >= 1),
  area text NOT NULL CHECK (char_length(trim(area)) >= 1),
  requested_date date NOT NULL DEFAULT CURRENT_DATE,
  preferred_delivery_boy_id uuid REFERENCES public.delivery_boys(id) ON DELETE SET NULL,
  notes text,
  request_status text NOT NULL DEFAULT 'pending' CHECK (request_status IN ('pending', 'approved', 'rejected')),
  reviewed_by_admin_id uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  approved_customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT chk_registration_review_consistency CHECK (
    (request_status = 'pending' AND reviewed_at IS NULL AND approved_customer_id IS NULL)
    OR (request_status = 'approved' AND reviewed_at IS NOT NULL AND approved_customer_id IS NOT NULL)
    OR (request_status = 'rejected' AND reviewed_at IS NOT NULL AND approved_customer_id IS NULL)
  )
);

CREATE INDEX idx_registration_requests_status_date
  ON public.customer_registration_requests (request_status, requested_date DESC);

CREATE INDEX idx_registration_requests_preferred_boy
  ON public.customer_registration_requests (preferred_delivery_boy_id);

CREATE TRIGGER trg_registration_requests_updated_at
  BEFORE UPDATE ON public.customer_registration_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. Billing Settings (Single agency-wide configuration row)
-- ----------------------------------------------------------------------------
CREATE TABLE public.billing_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  singleton_key boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton_key = true),
  monthly_subscription_amount numeric(10, 2) NOT NULL CHECK (monthly_subscription_amount > 0),
  due_day_of_month smallint NOT NULL CHECK (due_day_of_month BETWEEN 1 AND 31),
  updated_by_admin_id uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE TRIGGER trg_billing_settings_updated_at
  BEFORE UPDATE ON public.billing_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. Monthly Payment Records
--    Stores an immutable snapshot of the subscription amount per billing month.
--    Prevents duplicate payment entries for the same customer and month/year.
-- ----------------------------------------------------------------------------
CREATE TABLE public.monthly_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  billing_year smallint NOT NULL CHECK (billing_year BETWEEN 2000 AND 2100),
  billing_month smallint NOT NULL CHECK (billing_month BETWEEN 1 AND 12),
  billing_key text GENERATED ALWAYS AS (
    billing_year::text || '-' || lpad(billing_month::text, 2, '0')
  ) STORED,
  amount numeric(10, 2) NOT NULL CHECK (amount > 0),
  status text NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'pending')),
  method text CHECK (method IN ('cash', 'upi')),
  payment_date date,
  recorded_by_admin_id uuid REFERENCES public.admin_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT uq_monthly_payments_customer_period UNIQUE (customer_id, billing_year, billing_month),
  CONSTRAINT chk_monthly_payments_status_fields CHECK (
    (status = 'paid' AND method IS NOT NULL AND payment_date IS NOT NULL)
    OR (status = 'pending' AND method IS NULL AND payment_date IS NULL)
  )
);

CREATE INDEX idx_monthly_payments_period_status
  ON public.monthly_payments (billing_year DESC, billing_month DESC, status);

CREATE INDEX idx_monthly_payments_billing_key
  ON public.monthly_payments (billing_key);

CREATE INDEX idx_monthly_payments_customer_period
  ON public.monthly_payments (customer_id, billing_year DESC, billing_month DESC);

CREATE INDEX idx_monthly_payments_payment_date
  ON public.monthly_payments (payment_date DESC);

CREATE INDEX idx_monthly_payments_method
  ON public.monthly_payments (method)
  WHERE method IS NOT NULL;

CREATE TRIGGER trg_monthly_payments_updated_at
  BEFORE UPDATE ON public.monthly_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Enforce immutability of paid payment records and key billing identifiers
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
     OR NEW.billing_month IS DISTINCT FROM OLD.billing_month THEN
    RAISE EXCEPTION 'Payment identity, customer_id, and billing period cannot be changed on existing records.';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_monthly_payments_immutability
  BEFORE UPDATE ON public.monthly_payments
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_monthly_payments_immutability();

-- ============================================================================
-- Row Level Security (RLS) & Privilege Hardening
-- ============================================================================

REVOKE ALL ON public.admin_profiles,
  public.delivery_boys,
  public.delivery_routes,
  public.customers,
  public.customer_route_assignments,
  public.customer_registration_requests,
  public.billing_settings,
  public.monthly_payments FROM anon;

REVOKE DELETE ON public.billing_settings FROM authenticated;
REVOKE DELETE ON public.monthly_payments FROM authenticated;

ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_boys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_route_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_registration_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_payments ENABLE ROW LEVEL SECURITY;

-- Admin profiles: authenticated admin can view and update only their own row
CREATE POLICY "admin_profiles_select_own"
  ON public.admin_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = auth_user_id);

CREATE POLICY "admin_profiles_update_own"
  ON public.admin_profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = auth_user_id)
  WITH CHECK (auth.uid() = auth_user_id);

-- Delivery boys: admin-only CRUD
CREATE POLICY "delivery_boys_admin_select"
  ON public.delivery_boys FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "delivery_boys_admin_insert"
  ON public.delivery_boys FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "delivery_boys_admin_update"
  ON public.delivery_boys FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "delivery_boys_admin_delete"
  ON public.delivery_boys FOR DELETE TO authenticated
  USING (public.is_admin());

-- Delivery routes: admin-only CRUD
CREATE POLICY "delivery_routes_admin_select"
  ON public.delivery_routes FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "delivery_routes_admin_insert"
  ON public.delivery_routes FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "delivery_routes_admin_update"
  ON public.delivery_routes FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "delivery_routes_admin_delete"
  ON public.delivery_routes FOR DELETE TO authenticated
  USING (public.is_admin());

-- Customers: admin-only CRUD
CREATE POLICY "customers_admin_select"
  ON public.customers FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "customers_admin_insert"
  ON public.customers FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "customers_admin_update"
  ON public.customers FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "customers_admin_delete"
  ON public.customers FOR DELETE TO authenticated
  USING (public.is_admin());

-- Customer route assignments: admin-only CRUD
CREATE POLICY "customer_route_assignments_admin_select"
  ON public.customer_route_assignments FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "customer_route_assignments_admin_insert"
  ON public.customer_route_assignments FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "customer_route_assignments_admin_update"
  ON public.customer_route_assignments FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "customer_route_assignments_admin_delete"
  ON public.customer_route_assignments FOR DELETE TO authenticated
  USING (public.is_admin());

-- Customer registration requests: admin-only CRUD
CREATE POLICY "registration_requests_admin_select"
  ON public.customer_registration_requests FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "registration_requests_admin_insert"
  ON public.customer_registration_requests FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "registration_requests_admin_update"
  ON public.customer_registration_requests FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "registration_requests_admin_delete"
  ON public.customer_registration_requests FOR DELETE TO authenticated
  USING (public.is_admin());

-- Billing settings: admin-only read/insert/update (prevent accidental deletion)
CREATE POLICY "billing_settings_admin_select"
  ON public.billing_settings FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "billing_settings_admin_insert"
  ON public.billing_settings FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "billing_settings_admin_update"
  ON public.billing_settings FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Monthly payment records: admin-only select/insert and pending-to-paid updates only
CREATE POLICY "monthly_payments_admin_select"
  ON public.monthly_payments FOR SELECT TO authenticated
  USING (public.is_admin());

CREATE POLICY "monthly_payments_admin_insert"
  ON public.monthly_payments FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "monthly_payments_admin_update"
  ON public.monthly_payments FOR UPDATE TO authenticated
  USING (public.is_admin() AND status = 'pending')
  WITH CHECK (public.is_admin() AND status = 'paid');

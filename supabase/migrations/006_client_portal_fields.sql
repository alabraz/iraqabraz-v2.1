-- ============================================================================
-- ABRAZ Business Management System — Migration 006: Client Portal & Email Verification
-- Adds gender, date_of_birth, email_verified, and verified_at to public.customers,
-- enables least-privilege self-access for authenticated CLIENT users, and enforces
-- column-level protection preventing clients from altering email_verified or status.
-- Idempotent & safely re-runnable.
-- ============================================================================

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS gender TEXT CHECK (gender IN ('male', 'female')),
  ADD COLUMN IF NOT EXISTS date_of_birth DATE,
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_customers_user_id ON public.customers (user_id);

-- Enforce strict column-level protection when a non-staff client updates their own row
-- (allows system/backend roles: postgres, supabase_admin, service_role, and staff operators)
CREATE OR REPLACE FUNCTION public.protect_customer_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF current_user IN ('postgres', 'supabase_admin', 'service_role') THEN
    RETURN NEW;
  END IF;

  IF NOT public.is_staff_operator() THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.customer_type IS DISTINCT FROM OLD.customer_type
      OR NEW.source IS DISTINCT FROM OLD.source
      OR NEW.notes IS DISTINCT FROM OLD.notes
      OR NEW.status IS DISTINCT FROM OLD.status
      OR NEW.email_verified IS DISTINCT FROM OLD.email_verified
      OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
      OR NEW.created_by IS DISTINCT FROM OLD.created_by
      OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Insufficient privileges to modify protected customer attributes.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_customer_columns ON public.customers;
CREATE TRIGGER trg_protect_customer_columns
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.protect_customer_privileged_fields();

-- Allow authenticated clients to view and update only their own CRM customer record
DROP POLICY IF EXISTS "customers_client_select_own" ON public.customers;
CREATE POLICY "customers_client_select_own" ON public.customers
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "customers_client_update_own" ON public.customers;
CREATE POLICY "customers_client_update_own" ON public.customers
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Allow authenticated clients to view only their own submitted service requests
DROP POLICY IF EXISTS "service_requests_client_select_own" ON public.service_requests;
CREATE POLICY "service_requests_client_select_own" ON public.service_requests
  FOR SELECT TO authenticated
  USING (
    customer_id IN (
      SELECT c.id FROM public.customers c WHERE c.user_id = auth.uid()
    )
  );

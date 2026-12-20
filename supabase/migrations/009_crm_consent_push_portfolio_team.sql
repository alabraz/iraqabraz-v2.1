-- ============================================================================
-- Migration 009: Single-Admin Lockdown, Automated CRM, Cookie Consent,
-- Analytics-Gated Visitor Logs, Push Notifications, Portfolio Case Studies
-- & Admin-Managed Team Works
--
-- Strictly additive & idempotent on top of Migrations 001 through 008.
-- Safe to run in Supabase Dashboard -> SQL Editor -> New Query.
-- ============================================================================

-- 1. Enforce Single-Admin Security Boundary (Disable Team Portal / Sub-Admin Logins)
-- Redefine is_staff_operator() and has_permission() so ONLY SUPER_ADMIN / ADMIN
-- hold administrative privileges across all tables (zero MANAGER / TEAM_MEMBER portal bypass).
CREATE OR REPLACE FUNCTION public.is_staff_operator()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT public.is_admin_or_super();
$$;

CREATE OR REPLACE FUNCTION public.has_permission(p_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT public.is_admin_or_super();
$$;

REVOKE ALL ON FUNCTION public.has_permission(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT) TO authenticated, service_role;

-- Disable team self-edit & team portal privileges on team_members, projects, documents
DROP POLICY IF EXISTS "team_members_select_own_or_staff" ON public.team_members;
CREATE POLICY "team_members_select_own_or_staff" ON public.team_members
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "team_members_update_own_safe" ON public.team_members;

DROP POLICY IF EXISTS "projects_select_policy" ON public.projects;
CREATE POLICY "projects_select_policy" ON public.projects
  FOR SELECT TO anon, authenticated
  USING (is_published = true OR public.is_admin_or_super());

DROP POLICY IF EXISTS "project_members_select_own_or_staff" ON public.project_members;
CREATE POLICY "project_members_select_own_or_staff" ON public.project_members
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "documents_select_scoped" ON public.documents;
CREATE POLICY "documents_select_scoped" ON public.documents
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super() OR visibility = 'public');

-- Tighten Migration 008 policies on site_requests, site_request_history, and payment_receipts
-- so only ADMIN / SUPER_ADMIN can inspect or manage staff records.
DROP POLICY IF EXISTS "site_requests_staff_select" ON public.site_requests;
CREATE POLICY "site_requests_staff_select"
  ON public.site_requests
  FOR SELECT
  TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "site_requests_staff_update" ON public.site_requests;
CREATE POLICY "site_requests_staff_update"
  ON public.site_requests
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

DROP POLICY IF EXISTS "site_request_history_select" ON public.site_request_history;
CREATE POLICY "site_request_history_select"
  ON public.site_request_history
  FOR SELECT
  TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "site_request_history_insert" ON public.site_request_history;
CREATE POLICY "site_request_history_insert"
  ON public.site_request_history
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin_or_super());

DROP POLICY IF EXISTS "payment_receipts_staff_select" ON public.payment_receipts;
CREATE POLICY "payment_receipts_staff_select"
  ON public.payment_receipts
  FOR SELECT
  TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "payment_receipts_staff_update" ON public.payment_receipts;
CREATE POLICY "payment_receipts_staff_update"
  ON public.payment_receipts
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

-- 2. Extend public.customers for Automated CRM, Device Telemetry & Opt-In Geolocation
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS approx_location JSONB,
  ADD COLUMN IF NOT EXISTS device_type TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS os_name TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS browser_name TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS traffic_source TEXT DEFAULT 'direct',
  ADD COLUMN IF NOT EXISTS first_visit_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_visit_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS request_types JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS segment TEXT NOT NULL DEFAULT 'lead',
  ADD COLUMN IF NOT EXISTS tags JSONB NOT NULL DEFAULT '[]'::jsonb;

DO $$ BEGIN
  ALTER TABLE public.customers
    ADD CONSTRAINT chk_customers_segment
    CHECK (segment IN ('lead', 'active', 'vip', 'repeat', 'archived'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE UNIQUE INDEX IF NOT EXISTS uq_customers_email_nonempty_lower
    ON public.customers (lower(email))
    WHERE email IS NOT NULL AND length(pg_catalog.btrim(email)) > 0;
EXCEPTION WHEN unique_violation THEN
  CREATE INDEX IF NOT EXISTS idx_customers_email_nonempty_lower
    ON public.customers (lower(email));
END $$;

CREATE INDEX IF NOT EXISTS idx_customers_segment ON public.customers (segment);
CREATE INDEX IF NOT EXISTS idx_customers_last_visit ON public.customers (last_visit_at DESC);

-- Update column-level protection so clients cannot tamper with CRM segmentation or verification flags,
-- while still permitting them to update/clear their own opt-in approximate location.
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

  IF NOT public.is_admin_or_super() THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.customer_type IS DISTINCT FROM OLD.customer_type
      OR NEW.source IS DISTINCT FROM OLD.source
      OR NEW.notes IS DISTINCT FROM OLD.notes
      OR NEW.status IS DISTINCT FROM OLD.status
      OR NEW.segment IS DISTINCT FROM OLD.segment
      OR NEW.tags IS DISTINCT FROM OLD.tags
      OR NEW.request_types IS DISTINCT FROM OLD.request_types
      OR NEW.traffic_source IS DISTINCT FROM OLD.traffic_source
      OR NEW.first_visit_at IS DISTINCT FROM OLD.first_visit_at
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

-- 3. Extend public.site_requests with CRM Client Link & Sync Compatibility Columns
ALTER TABLE public.site_requests
  ADD COLUMN IF NOT EXISTS client_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS source_page TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS requester_company TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS summary TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS payment_method TEXT,
  ADD COLUMN IF NOT EXISTS payment_receipt_url TEXT,
  ADD COLUMN IF NOT EXISTS payment_notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS consent_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS device_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS approx_location JSONB;

CREATE INDEX IF NOT EXISTS idx_site_requests_client_id ON public.site_requests (client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_requests_requester_email ON public.site_requests (lower(requester_email));

-- Allow authenticated clients to view their own unified requests in Client Portal
DROP POLICY IF EXISTS "site_requests_client_select_own" ON public.site_requests;
CREATE POLICY "site_requests_client_select_own"
  ON public.site_requests
  FOR SELECT
  TO authenticated
  USING (
    client_id IN (
      SELECT c.id FROM public.customers c WHERE c.user_id = auth.uid()
    )
  );

-- 4. Cookie Consent Records (4 Categories + Independent Geolocation Flag)
CREATE TABLE IF NOT EXISTS public.consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id TEXT NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  email TEXT,
  necessary BOOLEAN NOT NULL DEFAULT true CHECK (necessary = true),
  analytics BOOLEAN NOT NULL DEFAULT false,
  preferences BOOLEAN NOT NULL DEFAULT false,
  notifications_marketing BOOLEAN NOT NULL DEFAULT false,
  geolocation_opt_in BOOLEAN NOT NULL DEFAULT false,
  policy_version TEXT NOT NULL DEFAULT '1.0',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_consent_records_visitor ON public.consent_records (visitor_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_consent_records_customer ON public.consent_records (customer_id);

DROP TRIGGER IF EXISTS trg_consent_records_updated_at ON public.consent_records;
CREATE TRIGGER trg_consent_records_updated_at
  BEFORE UPDATE ON public.consent_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.consent_records FROM PUBLIC;
GRANT INSERT ON TABLE public.consent_records TO anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.consent_records TO authenticated;
GRANT ALL ON TABLE public.consent_records TO service_role;

DROP POLICY IF EXISTS "consent_records_public_insert" ON public.consent_records;
CREATE POLICY "consent_records_public_insert"
  ON public.consent_records
  FOR INSERT TO anon, authenticated
  WITH CHECK (necessary = true);

DROP POLICY IF EXISTS "consent_records_admin_read_delete" ON public.consent_records;
CREATE POLICY "consent_records_admin_read_delete"
  ON public.consent_records
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "consent_records_admin_delete" ON public.consent_records;
CREATE POLICY "consent_records_admin_delete"
  ON public.consent_records
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

-- 5. Visitor Analytics Logs (Strictly Consent-Gated)
CREATE TABLE IF NOT EXISTS public.visitor_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id TEXT NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  page_path TEXT NOT NULL,
  traffic_source TEXT NOT NULL DEFAULT 'direct',
  device_type TEXT DEFAULT '',
  os_name TEXT DEFAULT '',
  browser_name TEXT DEFAULT '',
  country TEXT DEFAULT '',
  city TEXT DEFAULT '',
  consent_granted BOOLEAN NOT NULL DEFAULT true CHECK (consent_granted = true),
  visited_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_visitor_logs_visitor ON public.visitor_logs (visitor_id, visited_at DESC);
CREATE INDEX IF NOT EXISTS idx_visitor_logs_customer ON public.visitor_logs (customer_id, visited_at DESC);

ALTER TABLE public.visitor_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.visitor_logs FROM PUBLIC;
GRANT INSERT ON TABLE public.visitor_logs TO anon, authenticated;
GRANT SELECT, DELETE ON TABLE public.visitor_logs TO authenticated;
GRANT ALL ON TABLE public.visitor_logs TO service_role;

DROP POLICY IF EXISTS "visitor_logs_consented_insert" ON public.visitor_logs;
CREATE POLICY "visitor_logs_consented_insert"
  ON public.visitor_logs
  FOR INSERT TO anon, authenticated
  WITH CHECK (consent_granted = true AND customer_id IS NULL);

DROP POLICY IF EXISTS "visitor_logs_admin_select" ON public.visitor_logs;
CREATE POLICY "visitor_logs_admin_select"
  ON public.visitor_logs
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "visitor_logs_admin_delete" ON public.visitor_logs;
CREATE POLICY "visitor_logs_admin_delete"
  ON public.visitor_logs
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

-- 6. Push Notification Subscriptions & Client Notifications
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id TEXT NOT NULL UNIQUE,
  visitor_id TEXT,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  email TEXT,
  endpoint TEXT DEFAULT '',
  p256dh TEXT DEFAULT '',
  auth_key TEXT DEFAULT '',
  device_type TEXT DEFAULT '',
  browser_name TEXT DEFAULT '',
  os_name TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed')),
  preferences JSONB NOT NULL DEFAULT '{"orderStatus":true,"bookingConfirmations":true,"serviceUpdates":true,"orderCompletion":true,"offersAndUpdates":false}'::jsonb,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  unsubscribed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_customer ON public.push_subscriptions (customer_id);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_status ON public.push_subscriptions (status);

DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
  BEFORE UPDATE ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.push_subscriptions FROM PUBLIC;
GRANT INSERT ON TABLE public.push_subscriptions TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.push_subscriptions TO authenticated;
GRANT ALL ON TABLE public.push_subscriptions TO service_role;

DROP POLICY IF EXISTS "push_subscriptions_public_insert" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_public_insert"
  ON public.push_subscriptions
  FOR INSERT TO anon, authenticated
  WITH CHECK (customer_id IS NULL);

DROP POLICY IF EXISTS "push_subscriptions_client_or_admin_select" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_client_or_admin_select"
  ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR customer_id IN (SELECT c.id FROM public.customers c WHERE c.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "push_subscriptions_client_or_admin_update" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_client_or_admin_update"
  ON public.push_subscriptions
  FOR UPDATE TO authenticated
  USING (
    public.is_admin_or_super()
    OR customer_id IN (SELECT c.id FROM public.customers c WHERE c.user_id = auth.uid())
  )
  WITH CHECK (
    public.is_admin_or_super()
    OR customer_id IN (SELECT c.id FROM public.customers c WHERE c.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "push_subscriptions_admin_delete" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_admin_delete"
  ON public.push_subscriptions
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

CREATE TABLE IF NOT EXISTS public.client_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE,
  client_email TEXT NOT NULL,
  request_id UUID REFERENCES public.site_requests(id) ON DELETE SET NULL,
  request_number TEXT DEFAULT '',
  notification_kind TEXT NOT NULL CHECK (
    notification_kind IN ('order_status', 'booking_confirmation', 'service_update', 'order_completion', 'payment_update', 'offer')
  ),
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  message_ar TEXT NOT NULL,
  message_en TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_client_notifications_customer ON public.client_notifications (customer_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_client_notifications_email ON public.client_notifications (lower(client_email), created_at DESC);

ALTER TABLE public.client_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.client_notifications FROM PUBLIC, anon;
GRANT SELECT, UPDATE ON TABLE public.client_notifications TO authenticated;
GRANT INSERT, DELETE ON TABLE public.client_notifications TO authenticated;
GRANT ALL ON TABLE public.client_notifications TO service_role;

DROP POLICY IF EXISTS "client_notifications_select_own_or_admin" ON public.client_notifications;
CREATE POLICY "client_notifications_select_own_or_admin"
  ON public.client_notifications
  FOR SELECT TO authenticated
  USING (
    public.is_admin_or_super()
    OR customer_id IN (SELECT c.id FROM public.customers c WHERE c.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "client_notifications_update_read_own" ON public.client_notifications;
CREATE POLICY "client_notifications_update_read_own"
  ON public.client_notifications
  FOR UPDATE TO authenticated
  USING (
    public.is_admin_or_super()
    OR customer_id IN (SELECT c.id FROM public.customers c WHERE c.user_id = auth.uid())
  )
  WITH CHECK (
    public.is_admin_or_super()
    OR customer_id IN (SELECT c.id FROM public.customers c WHERE c.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "client_notifications_admin_insert" ON public.client_notifications;
CREATE POLICY "client_notifications_admin_insert"
  ON public.client_notifications
  FOR INSERT TO authenticated
  WITH CHECK (public.is_admin_or_super());

DROP POLICY IF EXISTS "client_notifications_admin_delete" ON public.client_notifications;
CREATE POLICY "client_notifications_admin_delete"
  ON public.client_notifications
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

-- 7. Extend public.projects for Full Portfolio Case Studies & 8 Entity Types
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS entity_type TEXT NOT NULL DEFAULT 'company',
  ADD COLUMN IF NOT EXISTS client_name_display TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_logo_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS show_client_name BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_client_logo BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS client_permitted BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS services_provided JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS technologies JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS entity_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pdf_attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS contributor_roles JSONB NOT NULL DEFAULT '[]'::jsonb;

DO $$ BEGIN
  ALTER TABLE public.projects
    ADD CONSTRAINT chk_projects_entity_type
    CHECK (entity_type IN ('individual', 'company', 'organization', 'office', 'team', 'institution', 'government', 'other'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 8. Admin-Managed Team Works, Achievements & Posts
CREATE TABLE IF NOT EXISTS public.team_works (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_member_id UUID NOT NULL REFERENCES public.team_members(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'achievement' CHECK (kind IN ('achievement', 'post', 'project')),
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  role_ar TEXT NOT NULL DEFAULT '',
  role_en TEXT NOT NULL DEFAULT '',
  work_date DATE,
  images JSONB NOT NULL DEFAULT '[]'::jsonb,
  pdf_attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_works_member ON public.team_works (team_member_id, is_visible, display_order);

DROP TRIGGER IF EXISTS trg_team_works_updated_at ON public.team_works;
CREATE TRIGGER trg_team_works_updated_at
  BEFORE UPDATE ON public.team_works
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.team_works ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.team_works FROM PUBLIC;
GRANT SELECT ON TABLE public.team_works TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.team_works TO authenticated;
GRANT ALL ON TABLE public.team_works TO service_role;

DROP POLICY IF EXISTS "team_works_public_select" ON public.team_works;
CREATE POLICY "team_works_public_select"
  ON public.team_works
  FOR SELECT TO anon, authenticated
  USING (is_visible = true OR public.is_admin_or_super());

DROP POLICY IF EXISTS "team_works_admin_manage" ON public.team_works;
CREATE POLICY "team_works_admin_manage"
  ON public.team_works
  FOR ALL TO authenticated
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

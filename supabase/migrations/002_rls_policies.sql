-- ============================================================================
-- ABRAZ+ Business Management System — Migration 002: Row Level Security (RLS)
-- Target: Supabase PostgreSQL
-- Least-privilege RLS on EVERY table.
-- SECURITY DEFINER is minimized strictly to `public.has_app_role` (to avoid
-- self-referential RLS recursion on `user_roles`), isolated with explicit
-- `SET search_path = public`, `auth.uid() IS NOT NULL` check, and restricted grants.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ISOLATED RBAC HELPER FUNCTIONS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_app_role(allowed_roles public.app_role[])
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.user_roles ur
      JOIN public.profiles p ON p.id = ur.user_id
      WHERE ur.user_id = auth.uid()
        AND p.is_active = true
        AND ur.role = ANY(allowed_roles)
    );
$$;

REVOKE ALL ON FUNCTION public.has_app_role(public.app_role[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_app_role(public.app_role[]) TO authenticated, service_role;

-- Thin SECURITY INVOKER wrappers (inherit caller privileges; no escalation)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT public.has_app_role(ARRAY['SUPER_ADMIN']::public.app_role[]);
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_super()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT public.has_app_role(ARRAY['SUPER_ADMIN', 'ADMIN']::public.app_role[]);
$$;

CREATE OR REPLACE FUNCTION public.is_staff_operator()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT public.has_app_role(ARRAY['SUPER_ADMIN', 'ADMIN', 'MANAGER']::public.app_role[]);
$$;

CREATE OR REPLACE FUNCTION public.is_team_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT public.has_app_role(ARRAY['TEAM_MEMBER']::public.app_role[]);
$$;

-- Standard SECURITY INVOKER ownership helpers (subject to caller RLS)
CREATE OR REPLACE FUNCTION public.current_team_member_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT tm.id
  FROM public.team_members tm
  WHERE tm.user_id = auth.uid()
    AND tm.membership_status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_assigned_to_project(target_project_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.project_members pm
    JOIN public.team_members tm ON tm.id = pm.team_member_id
    WHERE pm.project_id = target_project_id
      AND tm.user_id = auth.uid()
      AND tm.membership_status = 'active'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin_or_super() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff_operator() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_team_member() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_team_member_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_assigned_to_project(UUID) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. SAFE PUBLIC VIEW FOR TEAM DIRECTORY
-- Exposes strictly non-PII public profile columns (excludes email, phone, whatsapp, user_id)
-- Migration 007 later routes this view through `public.team_member_public_profiles`
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_team_profiles
WITH (security_invoker = true, security_barrier = true) AS
SELECT
  id,
  slug,
  full_name,
  full_name_ar,
  profile_photo,
  job_title,
  job_title_ar,
  department,
  specialization,
  specialization_ar,
  biography,
  biography_ar,
  skills,
  qualifications,
  employment_type,
  social_links,
  display_order,
  joined_at
FROM public.team_members
WHERE is_public = true
  AND membership_status = 'active';

GRANT SELECT ON public.public_team_profiles TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. ENABLE ROW LEVEL SECURITY ON EVERY CORE TABLE
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_request_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 4. LEAST-PRIVILEGE TABLE POLICIES
-- ----------------------------------------------------------------------------

-- PROFILES
DROP POLICY IF EXISTS "profiles_select_own_or_staff" ON public.profiles;
CREATE POLICY "profiles_select_own_or_staff" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_staff_operator());

DROP POLICY IF EXISTS "profiles_update_own_non_privileged" ON public.profiles;
CREATE POLICY "profiles_update_own_non_privileged" ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() AND is_active = true)
  WITH CHECK (
    id = auth.uid()
    AND is_active = true
    AND email = (SELECT p.email FROM public.profiles p WHERE p.id = auth.uid())
  );

DROP POLICY IF EXISTS "profiles_admin_all" ON public.profiles;
CREATE POLICY "profiles_admin_all" ON public.profiles
  FOR ALL TO authenticated
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

-- USER ROLES (Only SUPER_ADMIN may mutate; users can inspect only their own role)
DROP POLICY IF EXISTS "user_roles_select_own_or_admin" ON public.user_roles;
CREATE POLICY "user_roles_select_own_or_admin" ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin_or_super());

DROP POLICY IF EXISTS "user_roles_super_admin_manage" ON public.user_roles;
CREATE POLICY "user_roles_super_admin_manage" ON public.user_roles
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- CUSTOMERS (Zero public access; CRM strictly limited to staff operators)
DROP POLICY IF EXISTS "customers_staff_select" ON public.customers;
CREATE POLICY "customers_staff_select" ON public.customers
  FOR SELECT TO authenticated
  USING (public.is_staff_operator());

DROP POLICY IF EXISTS "customers_staff_insert" ON public.customers;
CREATE POLICY "customers_staff_insert" ON public.customers
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_operator());

DROP POLICY IF EXISTS "customers_staff_update" ON public.customers;
CREATE POLICY "customers_staff_update" ON public.customers
  FOR UPDATE TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

DROP POLICY IF EXISTS "customers_admin_delete" ON public.customers;
CREATE POLICY "customers_admin_delete" ON public.customers
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

-- SERVICES (Public sees active only; staff manages all)
DROP POLICY IF EXISTS "services_public_select_active" ON public.services;
CREATE POLICY "services_public_select_active" ON public.services
  FOR SELECT TO anon, authenticated
  USING (is_active = true OR public.is_staff_operator());

DROP POLICY IF EXISTS "services_staff_manage" ON public.services;
CREATE POLICY "services_staff_manage" ON public.services
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- TEAM MEMBERS (Self-select/update for own row; staff manage; zero anon table access)
REVOKE ALL ON public.team_members FROM PUBLIC, anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.team_members FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_members TO authenticated;
GRANT ALL ON public.team_members TO service_role;

DROP POLICY IF EXISTS "team_members_select_own_or_staff" ON public.team_members;
CREATE POLICY "team_members_select_own_or_staff" ON public.team_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_staff_operator());

DROP POLICY IF EXISTS "team_members_update_own_safe" ON public.team_members;
CREATE POLICY "team_members_update_own_safe" ON public.team_members
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND membership_status = 'active')
  WITH CHECK (
    user_id = auth.uid()
    AND membership_status = 'active'
  );

-- Enforce strict column-level protection when a non-staff member updates their own row
-- (allows system/backend roles: postgres, supabase_admin, service_role)
CREATE OR REPLACE FUNCTION public.protect_team_member_privileged_fields()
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
      OR NEW.slug IS DISTINCT FROM OLD.slug
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.job_title IS DISTINCT FROM OLD.job_title
      OR NEW.job_title_ar IS DISTINCT FROM OLD.job_title_ar
      OR NEW.department IS DISTINCT FROM OLD.department
      OR NEW.qualifications IS DISTINCT FROM OLD.qualifications
      OR NEW.employment_type IS DISTINCT FROM OLD.employment_type
      OR NEW.is_public IS DISTINCT FROM OLD.is_public
      OR NEW.membership_status IS DISTINCT FROM OLD.membership_status
      OR NEW.display_order IS DISTINCT FROM OLD.display_order
      OR NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN
      RAISE EXCEPTION 'Insufficient privileges to modify protected team member attributes.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_team_member_columns ON public.team_members;
CREATE TRIGGER trg_protect_team_member_columns
  BEFORE UPDATE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.protect_team_member_privileged_fields();

DROP POLICY IF EXISTS "team_members_staff_manage" ON public.team_members;
CREATE POLICY "team_members_staff_manage" ON public.team_members
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- SERVICE REQUESTS (Anon/authenticated INSERT-only with forced safe defaults; zero public reads)
DROP POLICY IF EXISTS "service_requests_public_insert" ON public.service_requests;
CREATE POLICY "service_requests_public_insert" ON public.service_requests
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    status = 'New'
    AND priority = 'medium'
    AND assigned_to IS NULL
    AND internal_notes = ''
    AND customer_id IS NULL
    AND source IN ('website', 'whatsapp', 'email', 'platform')
    AND jsonb_typeof(attachments) = 'array'
    AND jsonb_array_length(attachments) = 0
  );

DROP POLICY IF EXISTS "service_requests_staff_select" ON public.service_requests;
CREATE POLICY "service_requests_staff_select" ON public.service_requests
  FOR SELECT TO authenticated
  USING (
    public.is_staff_operator()
    OR assigned_to = public.current_team_member_id()
  );

DROP POLICY IF EXISTS "service_requests_staff_update" ON public.service_requests;
CREATE POLICY "service_requests_staff_update" ON public.service_requests
  FOR UPDATE TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

DROP POLICY IF EXISTS "service_requests_admin_delete" ON public.service_requests;
CREATE POLICY "service_requests_admin_delete" ON public.service_requests
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

-- SERVICE REQUEST STATUS HISTORY (Append-only audit trail)
REVOKE ALL ON public.service_request_status_history FROM PUBLIC, anon;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.service_request_status_history FROM authenticated;

DROP POLICY IF EXISTS "sr_history_staff_select" ON public.service_request_status_history;
CREATE POLICY "sr_history_staff_select" ON public.service_request_status_history
  FOR SELECT TO authenticated
  USING (public.is_staff_operator());

DROP POLICY IF EXISTS "sr_history_staff_insert" ON public.service_request_status_history;
CREATE POLICY "sr_history_staff_insert" ON public.service_request_status_history
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_operator());

-- TEAM APPLICATIONS (Anon/authenticated INSERT-only with forced 'New' status; zero public reads)
DROP POLICY IF EXISTS "team_applications_public_insert" ON public.team_applications;
CREATE POLICY "team_applications_public_insert" ON public.team_applications
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    application_status = 'New'
    AND admin_notes = ''
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND converted_team_member_id IS NULL
  );

DROP POLICY IF EXISTS "team_applications_staff_select" ON public.team_applications;
CREATE POLICY "team_applications_staff_select" ON public.team_applications
  FOR SELECT TO authenticated
  USING (public.is_staff_operator());

DROP POLICY IF EXISTS "team_applications_staff_update" ON public.team_applications;
CREATE POLICY "team_applications_staff_update" ON public.team_applications
  FOR UPDATE TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

DROP POLICY IF EXISTS "team_applications_admin_delete" ON public.team_applications;
CREATE POLICY "team_applications_admin_delete" ON public.team_applications
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

-- PROJECTS (Public sees published only; team sees assigned; staff manages)
DROP POLICY IF EXISTS "projects_select_policy" ON public.projects;
CREATE POLICY "projects_select_policy" ON public.projects
  FOR SELECT TO anon, authenticated
  USING (
    is_published = true
    OR public.is_staff_operator()
    OR public.is_assigned_to_project(id)
  );

DROP POLICY IF EXISTS "projects_staff_manage" ON public.projects;
CREATE POLICY "projects_staff_manage" ON public.projects
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- PROJECT MEMBERS
DROP POLICY IF EXISTS "project_members_select_own_or_staff" ON public.project_members;
CREATE POLICY "project_members_select_own_or_staff" ON public.project_members
  FOR SELECT TO authenticated
  USING (
    team_member_id = public.current_team_member_id()
    OR public.is_staff_operator()
  );

DROP POLICY IF EXISTS "project_members_staff_manage" ON public.project_members;
CREATE POLICY "project_members_staff_manage" ON public.project_members
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- DOCUMENTS
DROP POLICY IF EXISTS "documents_select_scoped" ON public.documents;
CREATE POLICY "documents_select_scoped" ON public.documents
  FOR SELECT TO authenticated
  USING (
    public.is_staff_operator()
    OR uploaded_by = auth.uid()
    OR visibility = 'public'
    OR (visibility = 'team' AND public.is_team_member())
  );

DROP POLICY IF EXISTS "documents_public_select" ON public.documents;
CREATE POLICY "documents_public_select" ON public.documents
  FOR SELECT TO anon
  USING (visibility = 'public');

DROP POLICY IF EXISTS "documents_staff_manage" ON public.documents;
DROP POLICY IF EXISTS "documents_staff_insert" ON public.documents;
CREATE POLICY "documents_staff_insert" ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_operator());

DROP POLICY IF EXISTS "documents_staff_update" ON public.documents;
CREATE POLICY "documents_staff_update" ON public.documents
  FOR UPDATE TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

DROP POLICY IF EXISTS "documents_admin_delete" ON public.documents;
CREATE POLICY "documents_admin_delete" ON public.documents
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

-- NOTIFICATIONS (Strict recipient scoping + column-restricted read status updates)
REVOKE UPDATE ON public.notifications FROM authenticated;
GRANT UPDATE (is_read, read_at) ON public.notifications TO authenticated;

DROP POLICY IF EXISTS "notifications_select_recipient_or_staff" ON public.notifications;
CREATE POLICY "notifications_select_recipient_or_staff" ON public.notifications
  FOR SELECT TO authenticated
  USING (
    recipient_user_id = auth.uid()
    OR (recipient_role IS NOT NULL AND public.has_app_role(ARRAY[recipient_role]))
    OR public.is_admin_or_super()
  );

DROP POLICY IF EXISTS "notifications_update_read_own" ON public.notifications;
CREATE POLICY "notifications_update_read_own" ON public.notifications
  FOR UPDATE TO authenticated
  USING (
    recipient_user_id = auth.uid()
    OR (recipient_role IS NOT NULL AND public.has_app_role(ARRAY[recipient_role]))
    OR public.is_admin_or_super()
  )
  WITH CHECK (
    recipient_user_id = auth.uid()
    OR (recipient_role IS NOT NULL AND public.has_app_role(ARRAY[recipient_role]))
    OR public.is_admin_or_super()
  );

DROP POLICY IF EXISTS "notifications_admin_insert_delete" ON public.notifications;
DROP POLICY IF EXISTS "notifications_staff_insert" ON public.notifications;
CREATE POLICY "notifications_staff_insert" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (public.is_staff_operator());

DROP POLICY IF EXISTS "notifications_admin_delete" ON public.notifications;
CREATE POLICY "notifications_admin_delete" ON public.notifications
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

-- ACTIVITY LOGS (Append-only for authenticated staff; read-only for Admin/Super Admin)
REVOKE ALL ON public.activity_logs FROM PUBLIC, anon;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.activity_logs FROM authenticated;

DROP POLICY IF EXISTS "activity_logs_admin_select" ON public.activity_logs;
CREATE POLICY "activity_logs_admin_select" ON public.activity_logs
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "activity_logs_staff_insert" ON public.activity_logs;
CREATE POLICY "activity_logs_staff_insert" ON public.activity_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_staff_operator()
    AND (actor_user_id IS NULL OR actor_user_id = auth.uid())
  );

-- CONTACT MESSAGES (Anon INSERT-only; staff reads/manages)
DROP POLICY IF EXISTS "contact_messages_public_insert" ON public.contact_messages;
CREATE POLICY "contact_messages_public_insert" ON public.contact_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'unread');

DROP POLICY IF EXISTS "contact_messages_staff_manage" ON public.contact_messages;
CREATE POLICY "contact_messages_staff_manage" ON public.contact_messages
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- COMPANY SETTINGS (Public read; only ADMIN/SUPER_ADMIN mutate)
DROP POLICY IF EXISTS "company_settings_public_select" ON public.company_settings;
CREATE POLICY "company_settings_public_select" ON public.company_settings
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "company_settings_admin_manage" ON public.company_settings;
CREATE POLICY "company_settings_admin_manage" ON public.company_settings
  FOR ALL TO authenticated
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

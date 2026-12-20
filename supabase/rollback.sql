-- ============================================================================
-- ABRAZ+ Business Management System — Rollback / Recovery Script
--
-- DESTRUCTIVE ACTION WARNING:
--   Executing this script permanently drops all 22 `public.*` tables with
--   `CASCADE` (deleting profiles, user_roles, customers, service_requests,
--   team_applications, team_members, projects, documents, courses, library,
--   notifications, activity_logs, and settings). Storage bucket objects and
--   `auth.users` rows are NOT dropped automatically, which leaves orphan files
--   unless cleaned separately.
--
-- NEVER run this script automatically or on a production database without a
-- verified full database backup. A non-empty data guard below aborts execution
-- automatically if operational user/customer data exists.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  has_live_data BOOLEAN := false;
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL AND EXISTS (SELECT 1 FROM public.profiles LIMIT 1) THEN
    has_live_data := true;
  ELSIF to_regclass('public.customers') IS NOT NULL AND EXISTS (SELECT 1 FROM public.customers LIMIT 1) THEN
    has_live_data := true;
  ELSIF to_regclass('public.team_members') IS NOT NULL AND EXISTS (SELECT 1 FROM public.team_members LIMIT 1) THEN
    has_live_data := true;
  ELSIF to_regclass('public.projects') IS NOT NULL AND EXISTS (SELECT 1 FROM public.projects LIMIT 1) THEN
    has_live_data := true;
  ELSIF to_regclass('public.service_requests') IS NOT NULL AND EXISTS (SELECT 1 FROM public.service_requests LIMIT 1) THEN
    has_live_data := true;
  ELSIF to_regclass('public.team_applications') IS NOT NULL AND EXISTS (SELECT 1 FROM public.team_applications LIMIT 1) THEN
    has_live_data := true;
  ELSIF to_regclass('public.courses') IS NOT NULL AND EXISTS (SELECT 1 FROM public.courses LIMIT 1) THEN
    has_live_data := true;
  ELSIF to_regclass('public.library_items') IS NOT NULL AND EXISTS (SELECT 1 FROM public.library_items LIMIT 1) THEN
    has_live_data := true;
  ELSIF to_regclass('public.documents') IS NOT NULL AND EXISTS (SELECT 1 FROM public.documents LIMIT 1) THEN
    has_live_data := true;
  END IF;

  IF has_live_data THEN
    RAISE EXCEPTION 'ROLLBACK ABORTED: Live records detected in public tables. Take a verified backup and manually clear operational rows before executing rollback.';
  END IF;
END $$;

-- 1. Drop Storage Policies (reversing Migration 003)
DROP POLICY IF EXISTS "team_avatars_public_read" ON storage.objects;
DROP POLICY IF EXISTS "team_avatars_authorized_write" ON storage.objects;
DROP POLICY IF EXISTS "team_avatars_authorized_update" ON storage.objects;
DROP POLICY IF EXISTS "team_avatars_staff_delete" ON storage.objects;
DROP POLICY IF EXISTS "project_assets_public_read" ON storage.objects;
DROP POLICY IF EXISTS "project_assets_staff_manage" ON storage.objects;
DROP POLICY IF EXISTS "team_resumes_staff_read" ON storage.objects;
DROP POLICY IF EXISTS "team_resumes_public_intake_insert" ON storage.objects;
DROP POLICY IF EXISTS "team_resumes_staff_insert" ON storage.objects;
DROP POLICY IF EXISTS "team_resumes_admin_delete" ON storage.objects;
DROP POLICY IF EXISTS "customer_attachments_staff_read" ON storage.objects;
DROP POLICY IF EXISTS "customer_attachments_public_intake_insert" ON storage.objects;
DROP POLICY IF EXISTS "customer_attachments_staff_insert" ON storage.objects;
DROP POLICY IF EXISTS "customer_attachments_admin_delete" ON storage.objects;
DROP POLICY IF EXISTS "company_documents_role_read" ON storage.objects;
DROP POLICY IF EXISTS "company_documents_staff_manage" ON storage.objects;

-- 2. Drop Auth User Trigger, Column Protection Triggers & Public View
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS trg_sync_team_member_public_profile ON public.team_members;
DROP TRIGGER IF EXISTS trg_protect_team_member_columns ON public.team_members;
DROP TRIGGER IF EXISTS trg_protect_customer_columns ON public.customers;
DROP VIEW IF EXISTS public.public_team_profiles;
DROP TABLE IF EXISTS public.team_member_public_profiles CASCADE;

-- 3. Drop Tables in Reverse Dependency Order
DROP TABLE IF EXISTS public.testimonials CASCADE;
DROP TABLE IF EXISTS public.pricing_packages CASCADE;
DROP TABLE IF EXISTS public.systems CASCADE;
DROP TABLE IF EXISTS public.library_items CASCADE;
DROP TABLE IF EXISTS public.library_categories CASCADE;
DROP TABLE IF EXISTS public.course_enrollments CASCADE;
DROP TABLE IF EXISTS public.courses CASCADE;

DROP TABLE IF EXISTS public.company_settings CASCADE;
DROP TABLE IF EXISTS public.contact_messages CASCADE;
DROP TABLE IF EXISTS public.activity_logs CASCADE;
DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.documents CASCADE;
DROP TABLE IF EXISTS public.project_members CASCADE;
DROP TABLE IF EXISTS public.projects CASCADE;
DROP TABLE IF EXISTS public.team_applications CASCADE;
DROP TABLE IF EXISTS public.service_request_status_history CASCADE;
DROP TABLE IF EXISTS public.service_requests CASCADE;
DROP TABLE IF EXISTS public.team_members CASCADE;
DROP TABLE IF EXISTS public.services CASCADE;
DROP TABLE IF EXISTS public.customers CASCADE;
DROP TABLE IF EXISTS public.user_roles CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- 4. Drop Helper Functions
DROP FUNCTION IF EXISTS public.sync_team_member_public_profile();
DROP FUNCTION IF EXISTS public.protect_customer_privileged_fields();
DROP FUNCTION IF EXISTS public.protect_team_member_privileged_fields();
DROP FUNCTION IF EXISTS public.is_assigned_to_project(UUID);
DROP FUNCTION IF EXISTS public.current_team_member_id();
DROP FUNCTION IF EXISTS public.is_team_member();
DROP FUNCTION IF EXISTS public.is_staff_operator();
DROP FUNCTION IF EXISTS public.is_admin_or_super();
DROP FUNCTION IF EXISTS public.is_super_admin();
DROP FUNCTION IF EXISTS public.has_app_role(public.app_role[]);
DROP FUNCTION IF EXISTS public.handle_new_auth_user();
DROP FUNCTION IF EXISTS public.set_updated_at();

-- 5. Drop Custom Enums
DROP TYPE IF EXISTS public.document_visibility;
DROP TYPE IF EXISTS public.project_status;
DROP TYPE IF EXISTS public.team_membership_status;
DROP TYPE IF EXISTS public.team_application_status;
DROP TYPE IF EXISTS public.employment_type;
DROP TYPE IF EXISTS public.request_priority;
DROP TYPE IF EXISTS public.service_request_status;
DROP TYPE IF EXISTS public.customer_status;
DROP TYPE IF EXISTS public.customer_type;
DROP TYPE IF EXISTS public.app_role;

COMMIT;

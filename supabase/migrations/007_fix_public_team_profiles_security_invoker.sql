-- ============================================================================
-- ABRAZ Business Management System — Migration 007:
-- Remediate Supabase Security Advisor warning on `public.public_team_profiles`
-- ("View public.public_team_profiles is defined with the SECURITY DEFINER property")
--
-- Security Architecture:
--   1. Separates non-PII public team directory rows into a dedicated RLS-protected
--      projection table (`public.team_member_public_profiles`) that NEVER stores
--      `email`, `phone`, `whatsapp`, `user_id`, or internal columns.
--   2. Automatically keeps `public.team_member_public_profiles` synchronized from
--      `public.team_members` via an internal trigger (only `is_public = true`
--      and `membership_status = 'active'` rows are published).
--   3. Redefines `public.public_team_profiles` with BOTH:
--        - `security_invoker = true` (eliminates the SECURITY DEFINER view warning)
--        - `security_barrier = true` (prevents filter pushdown side-channel leaks)
--   4. Hardens table and column-level privileges on `public.team_members` and
--      `public.team_member_public_profiles` so `anon` has ZERO privileges on
--      `public.team_members`, and authenticated `CLIENT` users cannot bypass the
--      view to read `email`, `phone`, `whatsapp`, or `user_id`.
--   5. Preserves 100% of existing `ADMIN`/`SUPER_ADMIN`/`MANAGER` and `TEAM_MEMBER`
--      policies, `current_team_member_id()`, `is_assigned_to_project()`, and
--      `trg_protect_team_member_columns` without data loss.
--
-- Idempotent & safely re-runnable on existing live Supabase databases.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. DEDICATED NON-PII PUBLIC DIRECTORY TABLE
--    Deliberately excludes email, phone, whatsapp, user_id, and internal notes.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.team_member_public_profiles (
  id UUID PRIMARY KEY REFERENCES public.team_members(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  full_name TEXT NOT NULL,
  full_name_ar TEXT DEFAULT '',
  profile_photo TEXT,
  job_title TEXT NOT NULL DEFAULT '',
  job_title_ar TEXT DEFAULT '',
  department TEXT DEFAULT '',
  specialization TEXT NOT NULL DEFAULT '',
  specialization_ar TEXT DEFAULT '',
  biography TEXT DEFAULT '',
  biography_ar TEXT DEFAULT '',
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  qualifications TEXT DEFAULT '',
  employment_type public.employment_type NOT NULL DEFAULT 'Full-time',
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT true,
  membership_status public.team_membership_status NOT NULL DEFAULT 'active',
  display_order INTEGER NOT NULL DEFAULT 0,
  joined_at DATE NOT NULL DEFAULT CURRENT_DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_member_public_profiles_order
  ON public.team_member_public_profiles (membership_status, is_public, display_order);

CREATE INDEX IF NOT EXISTS idx_team_member_public_profiles_slug
  ON public.team_member_public_profiles (slug);

-- ----------------------------------------------------------------------------
-- 2. INTERNAL SYNC TRIGGER FUNCTION (NO PII COPIED; ZERO DIRECT RPC ACCESS)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_team_member_public_profile()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.team_member_public_profiles WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  IF NEW.is_public = true AND NEW.membership_status = 'active' THEN
    INSERT INTO public.team_member_public_profiles (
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
      is_public,
      membership_status,
      display_order,
      joined_at,
      updated_at
    )
    VALUES (
      NEW.id,
      NEW.slug,
      NEW.full_name,
      NEW.full_name_ar,
      NEW.profile_photo,
      NEW.job_title,
      NEW.job_title_ar,
      NEW.department,
      NEW.specialization,
      NEW.specialization_ar,
      NEW.biography,
      NEW.biography_ar,
      NEW.skills,
      NEW.qualifications,
      NEW.employment_type,
      NEW.social_links,
      NEW.is_public,
      NEW.membership_status,
      NEW.display_order,
      NEW.joined_at,
      pg_catalog.now()
    )
    ON CONFLICT (id) DO UPDATE SET
      slug = EXCLUDED.slug,
      full_name = EXCLUDED.full_name,
      full_name_ar = EXCLUDED.full_name_ar,
      profile_photo = EXCLUDED.profile_photo,
      job_title = EXCLUDED.job_title,
      job_title_ar = EXCLUDED.job_title_ar,
      department = EXCLUDED.department,
      specialization = EXCLUDED.specialization,
      specialization_ar = EXCLUDED.specialization_ar,
      biography = EXCLUDED.biography,
      biography_ar = EXCLUDED.biography_ar,
      skills = EXCLUDED.skills,
      qualifications = EXCLUDED.qualifications,
      employment_type = EXCLUDED.employment_type,
      social_links = EXCLUDED.social_links,
      is_public = EXCLUDED.is_public,
      membership_status = EXCLUDED.membership_status,
      display_order = EXCLUDED.display_order,
      joined_at = EXCLUDED.joined_at,
      updated_at = pg_catalog.now();
  ELSE
    DELETE FROM public.team_member_public_profiles WHERE id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_team_member_public_profile() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_team_member_public_profile() TO service_role;

DROP TRIGGER IF EXISTS trg_sync_team_member_public_profile ON public.team_members;
CREATE TRIGGER trg_sync_team_member_public_profile
  AFTER INSERT OR UPDATE OR DELETE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.sync_team_member_public_profile();

-- ----------------------------------------------------------------------------
-- 3. IDEMPOTENT BACKFILL & CLEANUP FROM EXISTING `public.team_members`
-- ----------------------------------------------------------------------------
DELETE FROM public.team_member_public_profiles p
WHERE NOT EXISTS (
  SELECT 1
  FROM public.team_members tm
  WHERE tm.id = p.id
    AND tm.is_public = true
    AND tm.membership_status = 'active'
);

INSERT INTO public.team_member_public_profiles (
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
  is_public,
  membership_status,
  display_order,
  joined_at,
  updated_at
)
SELECT
  tm.id,
  tm.slug,
  tm.full_name,
  tm.full_name_ar,
  tm.profile_photo,
  tm.job_title,
  tm.job_title_ar,
  tm.department,
  tm.specialization,
  tm.specialization_ar,
  tm.biography,
  tm.biography_ar,
  tm.skills,
  tm.qualifications,
  tm.employment_type,
  tm.social_links,
  tm.is_public,
  tm.membership_status,
  tm.display_order,
  tm.joined_at,
  now()
FROM public.team_members tm
WHERE tm.is_public = true
  AND tm.membership_status = 'active'
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  full_name = EXCLUDED.full_name,
  full_name_ar = EXCLUDED.full_name_ar,
  profile_photo = EXCLUDED.profile_photo,
  job_title = EXCLUDED.job_title,
  job_title_ar = EXCLUDED.job_title_ar,
  department = EXCLUDED.department,
  specialization = EXCLUDED.specialization,
  specialization_ar = EXCLUDED.specialization_ar,
  biography = EXCLUDED.biography,
  biography_ar = EXCLUDED.biography_ar,
  skills = EXCLUDED.skills,
  qualifications = EXCLUDED.qualifications,
  employment_type = EXCLUDED.employment_type,
  social_links = EXCLUDED.social_links,
  is_public = EXCLUDED.is_public,
  membership_status = EXCLUDED.membership_status,
  display_order = EXCLUDED.display_order,
  joined_at = EXCLUDED.joined_at,
  updated_at = now();

-- ----------------------------------------------------------------------------
-- 4. RLS & LEAST-PRIVILEGE COLUMN GRANTS ON `team_member_public_profiles`
-- ----------------------------------------------------------------------------
ALTER TABLE public.team_member_public_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_member_public_profiles FORCE ROW LEVEL SECURITY;

REVOKE ALL ON public.team_member_public_profiles FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.team_member_public_profiles TO service_role;

GRANT SELECT (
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
  is_public,
  membership_status,
  display_order,
  joined_at
) ON public.team_member_public_profiles TO anon, authenticated;

DROP POLICY IF EXISTS "team_member_public_profiles_read_active" ON public.team_member_public_profiles;
CREATE POLICY "team_member_public_profiles_read_active" ON public.team_member_public_profiles
  FOR SELECT TO anon, authenticated
  USING (is_public = true AND membership_status = 'active');

-- Allows internal trigger synchronization even if migration owner lacks BYPASSRLS under FORCE RLS;
-- anon and authenticated still have zero INSERT/UPDATE/DELETE privileges on this table.
DROP POLICY IF EXISTS "team_member_public_profiles_trigger_sync" ON public.team_member_public_profiles;
CREATE POLICY "team_member_public_profiles_trigger_sync" ON public.team_member_public_profiles
  FOR ALL TO CURRENT_USER
  USING (pg_catalog.pg_trigger_depth() > 0)
  WITH CHECK (pg_catalog.pg_trigger_depth() > 0);

-- ----------------------------------------------------------------------------
-- 5. HARDEN `public.team_members` PRIVILEGES & RE-AFFIRM LEAST-PRIVILEGE RLS
--    - Zero privileges for `anon` (neither table-wide nor column-level)
--    - `authenticated` remains strictly governed by `team_members_select_own_or_staff`,
--      `team_members_update_own_safe`, `trg_protect_team_member_columns`, and
--      `team_members_staff_manage`
-- ----------------------------------------------------------------------------
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.team_members FROM PUBLIC, anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.team_members FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_members TO authenticated;
GRANT ALL ON public.team_members TO service_role;

DROP POLICY IF EXISTS "team_members_public_select" ON public.team_members;
DROP POLICY IF EXISTS "team_members_anon_select" ON public.team_members;

-- Ensure core RLS policies from Migration 002 are present and intact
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

DROP POLICY IF EXISTS "team_members_staff_manage" ON public.team_members;
CREATE POLICY "team_members_staff_manage" ON public.team_members
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- Re-affirm trigger allowing system/backend roles (postgres, supabase_admin, service_role)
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

-- ----------------------------------------------------------------------------
-- 6. REDEFINE `public.public_team_profiles` WITH `security_invoker = true`
--    Preserves exact column list, order, types, and filter semantics.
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
FROM public.team_member_public_profiles
WHERE is_public = true
  AND membership_status = 'active';

REVOKE ALL ON public.public_team_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_team_profiles TO anon, authenticated, service_role;

COMMIT;

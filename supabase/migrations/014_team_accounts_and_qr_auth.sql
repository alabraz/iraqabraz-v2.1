-- ============================================================================
-- Migration 014: Team Member Accounts (TEAM_MEMBER RBAC), Strict RLS &
-- Secure QR Google Authentication Handoff Registry
--
-- Strictly additive & idempotent on top of Migrations 001 through 013.
-- PRESERVES Migration 011 single SUPER_ADMIN constraint completely!
-- Safe to execute in Supabase Dashboard -> SQL Editor -> New Query.
-- ============================================================================

-- 1. Confirm single SUPER_ADMIN invariants remain strictly enforced (no-op if already present)
CREATE UNIQUE INDEX IF NOT EXISTS uq_single_super_admin_role
  ON public.user_roles ((role))
  WHERE role = 'SUPER_ADMIN'::public.app_role;

CREATE UNIQUE INDEX IF NOT EXISTS uq_single_internal_admin_identity
  ON public.internal_auth_identities ((account_scope))
  WHERE account_scope = 'admin';

-- 2. Extend public.team_members additively for managed TEAM_MEMBER auth accounts
ALTER TABLE public.team_members
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS username TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';

DO $$ BEGIN
  ALTER TABLE public.team_members
    ADD CONSTRAINT chk_team_members_status
    CHECK (status IN ('active', 'suspended', 'archived'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Keep auth_user_id synced from legacy user_id where present
UPDATE public.team_members
  SET auth_user_id = user_id
  WHERE auth_user_id IS NULL AND user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_team_members_auth_user_id
  ON public.team_members (auth_user_id);

CREATE INDEX IF NOT EXISTS idx_team_members_username_lower
  ON public.team_members (lower(username))
  WHERE username IS NOT NULL;

-- 3. Narrowly re-enable is_team_member() strictly for active TEAM_MEMBER accounts.
--    Admin helpers (is_admin_or_super, is_staff_operator, has_permission) remain SUPER_ADMIN-ONLY!
CREATE OR REPLACE FUNCTION public.is_team_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    JOIN public.team_members tm
      ON (tm.auth_user_id = ur.user_id OR tm.user_id = ur.user_id)
    WHERE ur.user_id = auth.uid()
      AND ur.role = 'TEAM_MEMBER'::public.app_role
      AND p.is_active = true
      AND tm.status = 'active'
      AND tm.membership_status = 'active'::public.team_membership_status
  );
$$;

REVOKE ALL ON FUNCTION public.is_team_member() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_team_member() TO authenticated, service_role;

-- 4. Protect privileged columns on team_members against any self-escalation
CREATE OR REPLACE FUNCTION public.protect_team_member_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND current_setting('role', true) <> 'service_role'
     AND NOT public.is_super_admin() THEN
    IF NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Cannot modify team member id' USING ERRCODE = '42501';
    END IF;
    IF NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Cannot modify linked auth user' USING ERRCODE = '42501';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Cannot modify team member email' USING ERRCODE = '42501';
    END IF;
    IF NEW.username IS DISTINCT FROM OLD.username THEN
      RAISE EXCEPTION 'Cannot modify team member username' USING ERRCODE = '42501';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.membership_status IS DISTINCT FROM OLD.membership_status THEN
      RAISE EXCEPTION 'Cannot modify account status' USING ERRCODE = '42501';
    END IF;
    IF NEW.is_public IS DISTINCT FROM OLD.is_public
       OR NEW.display_order IS DISTINCT FROM OLD.display_order THEN
      RAISE EXCEPTION 'Cannot modify directory visibility or ordering' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_team_member_privileged_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_team_member_privileged_fields ON public.team_members;
CREATE TRIGGER trg_protect_team_member_privileged_fields
  BEFORE UPDATE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.protect_team_member_privileged_fields();

-- 5. Strict Row Level Security on public.team_members
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "team_members_select_own_or_super" ON public.team_members;
CREATE POLICY "team_members_select_own_or_super"
  ON public.team_members
  FOR SELECT TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR user_id = auth.uid()
    OR public.is_super_admin()
  );

DROP POLICY IF EXISTS "team_members_update_own_allowed" ON public.team_members;
CREATE POLICY "team_members_update_own_allowed"
  ON public.team_members
  FOR UPDATE TO authenticated
  USING (
    (auth_user_id = auth.uid() OR user_id = auth.uid())
    AND status = 'active'
    AND membership_status = 'active'::public.team_membership_status
  )
  WITH CHECK (
    (auth_user_id = auth.uid() OR user_id = auth.uid())
    AND status = 'active'
    AND membership_status = 'active'::public.team_membership_status
  );

DROP POLICY IF EXISTS "team_members_super_admin_manage" ON public.team_members;
CREATE POLICY "team_members_super_admin_manage"
  ON public.team_members
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Narrow column-level UPDATE grant for authenticated users (defense in depth alongside trigger)
REVOKE INSERT, DELETE, TRUNCATE ON TABLE public.team_members FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.team_members TO authenticated;
GRANT UPDATE (full_name, full_name_ar, profile_photo, avatar_url, job_title, job_title_ar, biography, biography_ar, bio, updated_at)
  ON TABLE public.team_members TO authenticated;
GRANT ALL ON TABLE public.team_members TO service_role;

-- 6. Server-side Team Session Registry (service_role ONLY)
CREATE TABLE IF NOT EXISTS public.team_sessions (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  team_member_id UUID NOT NULL REFERENCES public.team_members(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  ip_address TEXT DEFAULT '',
  user_agent TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_sessions_user_active
  ON public.team_sessions (user_id, revoked_at, expires_at DESC);

ALTER TABLE public.team_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_sessions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.team_sessions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.team_sessions TO service_role;

-- 7. Secure QR Google Auth Handoff Registry (service_role ONLY; stores SHA-256 hashes only)
CREATE TABLE IF NOT EXISTS public.qr_auth_sessions (
  id TEXT PRIMARY KEY,
  nonce_hash TEXT NOT NULL,
  desktop_secret_hash TEXT NOT NULL,
  scan_token_hash TEXT NOT NULL,
  exchange_code_hash TEXT,
  status TEXT NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'scanned', 'authenticating', 'approved', 'expired', 'rejected', 'error', 'consumed')),
  approved_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  approved_role TEXT CHECK (approved_role IS NULL OR approved_role IN ('super_admin', 'team_member')),
  approved_username TEXT,
  approved_display_name TEXT,
  approved_team_member_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  approved_email TEXT,
  error_message TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qr_auth_sessions_expires
  ON public.qr_auth_sessions (expires_at);

DROP TRIGGER IF EXISTS trg_qr_auth_sessions_updated_at ON public.qr_auth_sessions;
CREATE TRIGGER trg_qr_auth_sessions_updated_at
  BEFORE UPDATE ON public.qr_auth_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.qr_auth_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qr_auth_sessions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.qr_auth_sessions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.qr_auth_sessions TO service_role;

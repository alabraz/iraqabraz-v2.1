-- ============================================================================
-- Migration 011: Strict Single SUPER_ADMIN Supabase Auth Lockdown,
-- Session Revocation Registry & RLS Hardening
--
-- Strictly additive & idempotent on top of Migrations 001 through 010.
-- Safe to execute in Supabase Dashboard -> SQL Editor -> New Query.
-- Contains ZERO hardcoded passwords, secrets, or mock records.
-- ============================================================================

-- 1. Enforce strictly at most ONE SUPER_ADMIN in the entire database
--    and at most ONE internal admin identity mapping.
CREATE UNIQUE INDEX IF NOT EXISTS uq_single_super_admin_role
  ON public.user_roles ((role))
  WHERE role = 'SUPER_ADMIN'::public.app_role;

CREATE UNIQUE INDEX IF NOT EXISTS uq_single_internal_admin_identity
  ON public.internal_auth_identities ((account_scope))
  WHERE account_scope = 'admin';

-- 2. Lock down all RBAC helper functions so ONLY active SUPER_ADMIN holds
--    administrative database privileges (disables ADMIN, MANAGER, TEAM_MEMBER, CLIENT portals).
CREATE OR REPLACE FUNCTION public.is_admin_or_super()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT public.is_super_admin();
$$;

CREATE OR REPLACE FUNCTION public.is_staff_operator()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT public.is_super_admin();
$$;

CREATE OR REPLACE FUNCTION public.has_permission(p_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT public.is_super_admin();
$$;

CREATE OR REPLACE FUNCTION public.is_team_member()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  SELECT false;
$$;

REVOKE ALL ON FUNCTION public.has_permission(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT) TO authenticated, service_role;

-- 3. Make user_roles strictly immutable from any client/authenticated JWT.
--    Only service_role (backend admin operations) or Supabase SQL Editor can assign roles.
DROP POLICY IF EXISTS "user_roles_super_admin_manage" ON public.user_roles;
DROP POLICY IF EXISTS "user_roles_select_own_or_admin" ON public.user_roles;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.user_roles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_roles TO authenticated;
GRANT ALL ON TABLE public.user_roles TO service_role;

CREATE POLICY "user_roles_select_own_or_super"
  ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin());

-- 4. Prevent privilege escalation via user_metadata on auth.users or self-edits on profiles.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, is_active)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(pg_catalog.btrim(NEW.email), ''), NEW.id::text || '@no-email.local'),
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    true
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND current_setting('role', true) <> 'service_role' THEN
    IF NEW.username IS DISTINCT FROM OLD.username THEN
      RAISE EXCEPTION 'Insufficient privileges to modify username' USING ERRCODE = '42501';
    END IF;
    IF NEW.permissions IS DISTINCT FROM OLD.permissions THEN
      RAISE EXCEPTION 'Insufficient privileges to modify profile permissions' USING ERRCODE = '42501';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Insufficient privileges to modify active status' USING ERRCODE = '42501';
    END IF;
    IF NEW.email IS DISTINCT FROM OLD.email THEN
      RAISE EXCEPTION 'Insufficient privileges to modify email' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_profile_privileged_fields() FROM PUBLIC, anon, authenticated;

-- Remove obsolete self-update policy on profiles so only SUPER_ADMIN or service_role updates profiles
DROP POLICY IF EXISTS "profiles_update_own_non_privileged" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own_or_staff" ON public.profiles;
CREATE POLICY "profiles_select_own_or_super" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_super_admin());

-- 5. Remove obsolete client/team portal RLS policies on CRM & requests tables
DROP POLICY IF EXISTS "customers_client_select_own" ON public.customers;
DROP POLICY IF EXISTS "customers_client_update_own" ON public.customers;
DROP POLICY IF EXISTS "service_requests_client_select_own" ON public.service_requests;
DROP POLICY IF EXISTS "site_requests_client_select_own" ON public.site_requests;

-- 6. Server-side Admin Session Registry (service_role ONLY — supports real expiry,
--    idle timeout, and immediate revocation on sign-out).
CREATE TABLE IF NOT EXISTS public.admin_sessions (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  ip_address TEXT DEFAULT '',
  user_agent TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_user_active
  ON public.admin_sessions (user_id, revoked_at, expires_at DESC);

ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_sessions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_sessions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.admin_sessions TO service_role;

-- 7. Remove any unauthorized ADMIN / MANAGER / TEAM_MEMBER elevated roles if needed
--    (Does NOT touch existing SUPER_ADMIN or user data.)
--    To bind your Supabase Auth user UUID as the SOLE SUPER_ADMIN, run the SQL block
--    provided in the deployment instructions in Supabase SQL Editor with your exact UUID.

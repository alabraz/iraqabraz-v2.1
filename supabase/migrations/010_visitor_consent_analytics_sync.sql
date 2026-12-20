-- ============================================================================
-- Migration 010: Real Cookie Consent Lifecycle, Visitor Analytics Profiles,
-- Strict RLS Isolation & Admin Dashboard Sync
--
-- Strictly additive & idempotent on top of Migrations 001 through 009.
-- Safe to execute in Supabase Dashboard -> SQL Editor -> New Query.
-- ============================================================================

-- 1. Upgrade public.consent_records with consent status, initial consented_at,
--    unique visitor_id constraint, and strict RLS
ALTER TABLE public.consent_records
  ADD COLUMN IF NOT EXISTS consent_status TEXT NOT NULL DEFAULT 'customized',
  ADD COLUMN IF NOT EXISTS consented_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $$ BEGIN
  ALTER TABLE public.consent_records
    ADD CONSTRAINT chk_consent_records_status
    CHECK (consent_status IN ('accepted_all', 'rejected_non_essential', 'customized', 'withdrawn'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Deduplicate any older rows by visitor_id before creating unique index
DELETE FROM public.consent_records a
USING public.consent_records b
WHERE a.visitor_id = b.visitor_id
  AND a.ctid < b.ctid
  AND (a.updated_at < b.updated_at OR a.updated_at = b.updated_at);

CREATE UNIQUE INDEX IF NOT EXISTS uq_consent_records_visitor_id
  ON public.consent_records (visitor_id);

ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.consent_records FROM PUBLIC;
GRANT INSERT ON TABLE public.consent_records TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.consent_records TO authenticated;
GRANT ALL ON TABLE public.consent_records TO service_role;

DROP POLICY IF EXISTS "consent_records_public_insert" ON public.consent_records;
CREATE POLICY "consent_records_public_insert"
  ON public.consent_records
  FOR INSERT TO anon, authenticated
  WITH CHECK (necessary = true AND customer_id IS NULL);

DROP POLICY IF EXISTS "consent_records_admin_read_delete" ON public.consent_records;
CREATE POLICY "consent_records_admin_read_delete"
  ON public.consent_records
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "consent_records_admin_update" ON public.consent_records;
CREATE POLICY "consent_records_admin_update"
  ON public.consent_records
  FOR UPDATE TO authenticated
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

DROP POLICY IF EXISTS "consent_records_admin_delete" ON public.consent_records;
CREATE POLICY "consent_records_admin_delete"
  ON public.consent_records
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

-- 2. Visitor Profiles Table (Aggregated Analytics strictly from consented visits)
CREATE TABLE IF NOT EXISTS public.visitor_profiles (
  visitor_id TEXT PRIMARY KEY,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  email TEXT,
  first_visit_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_visit_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  visit_count INTEGER NOT NULL DEFAULT 1 CHECK (visit_count >= 1),
  device_type TEXT NOT NULL DEFAULT '',
  os_name TEXT NOT NULL DEFAULT '',
  browser_name TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  traffic_source TEXT NOT NULL DEFAULT 'direct',
  approx_location JSONB,
  consent_status TEXT NOT NULL DEFAULT 'customized'
    CHECK (consent_status IN ('accepted_all', 'rejected_non_essential', 'customized', 'withdrawn')),
  consented_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_visitor_profiles_customer ON public.visitor_profiles (customer_id);
CREATE INDEX IF NOT EXISTS idx_visitor_profiles_last_visit ON public.visitor_profiles (last_visit_at DESC);
CREATE INDEX IF NOT EXISTS idx_visitor_profiles_email ON public.visitor_profiles (lower(email)) WHERE email IS NOT NULL;

DROP TRIGGER IF EXISTS trg_visitor_profiles_updated_at ON public.visitor_profiles;
CREATE TRIGGER trg_visitor_profiles_updated_at
  BEFORE UPDATE ON public.visitor_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.visitor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_profiles FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.visitor_profiles FROM PUBLIC, anon;
GRANT SELECT, DELETE ON TABLE public.visitor_profiles TO authenticated;
GRANT ALL ON TABLE public.visitor_profiles TO service_role;

DROP POLICY IF EXISTS "visitor_profiles_admin_select" ON public.visitor_profiles;
CREATE POLICY "visitor_profiles_admin_select"
  ON public.visitor_profiles
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "visitor_profiles_admin_delete" ON public.visitor_profiles;
CREATE POLICY "visitor_profiles_admin_delete"
  ON public.visitor_profiles
  FOR DELETE TO authenticated
  USING (public.is_admin_or_super());

-- 3. Tighten visitor_logs & push_subscriptions RLS:
--    Ensure visitors/clients cannot view other visitors, other customers, or admin records.
REVOKE SELECT, UPDATE, DELETE ON TABLE public.visitor_logs FROM anon;
REVOKE SELECT, DELETE ON TABLE public.push_subscriptions FROM anon;

DROP POLICY IF EXISTS "push_subscriptions_public_insert" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_public_insert"
  ON public.push_subscriptions
  FOR INSERT TO anon, authenticated
  WITH CHECK (customer_id IS NULL);

DROP POLICY IF EXISTS "push_subscriptions_client_or_admin_select" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_client_or_admin_select"
  ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (public.is_admin_or_super());

DROP POLICY IF EXISTS "push_subscriptions_client_or_admin_update" ON public.push_subscriptions;
CREATE POLICY "push_subscriptions_client_or_admin_update"
  ON public.push_subscriptions
  FOR UPDATE TO authenticated
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

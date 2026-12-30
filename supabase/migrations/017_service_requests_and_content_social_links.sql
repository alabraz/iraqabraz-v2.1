-- ============================================================================
-- ABRAZ Business Platform — Migration 017
-- Unified Service Requests Enhancement + Centralized Content Social Links
-- Target: Supabase PostgreSQL (https://iraqabraz.com/)
-- Idempotent & safely re-runnable. Contains ZERO mock/sample rows.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. ENHANCE public.service_requests (Preserve all existing rows & columns)
-- ----------------------------------------------------------------------------
ALTER TABLE public.service_requests
  ADD COLUMN IF NOT EXISTS request_number TEXT,
  ADD COLUMN IF NOT EXISTS business_activity TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS service_name_snapshot TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS project_id TEXT,
  ADD COLUMN IF NOT EXISTS project_name_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS partner_id TEXT,
  ADD COLUMN IF NOT EXISTS partner_name_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS source_type TEXT NOT NULL DEFAULT 'direct',
  ADD COLUMN IF NOT EXISTS source_id TEXT,
  ADD COLUMN IF NOT EXISTS source_label_snapshot TEXT,
  ADD COLUMN IF NOT EXISTS request_intent TEXT NOT NULL DEFAULT 'service_inquiry',
  ADD COLUMN IF NOT EXISTS additional_notes TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

ALTER TABLE public.service_requests
  ALTER COLUMN requester_email DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_service_requests_request_number
  ON public.service_requests (request_number)
  WHERE request_number IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_service_requests_idempotency_key
  ON public.service_requests (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_service_requests_source
  ON public.service_requests (source_type, source_id);

CREATE INDEX IF NOT EXISTS idx_service_requests_project_id
  ON public.service_requests (project_id)
  WHERE project_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_service_requests_partner_id
  ON public.service_requests (partner_id)
  WHERE partner_id IS NOT NULL;

-- Ensure source_type and request_intent values remain bounded safely
DO $$ BEGIN
  ALTER TABLE public.service_requests
    ADD CONSTRAINT chk_service_requests_source_type
    CHECK (source_type IN (
      'direct', 'home', 'service', 'project', 'partner',
      'client', 'brand_identity', 'article', 'post', 'reel',
      'system', 'pricing', 'contact', 'methodology', 'about'
    ));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ----------------------------------------------------------------------------
-- 2. CENTRALIZED CONTENT SOCIAL & EXTERNAL LINKS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.content_social_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN (
    'article', 'post', 'partner', 'project', 'service', 'team_member', 'reel'
  )),
  entity_id TEXT NOT NULL CHECK (char_length(btrim(entity_id)) > 0),
  platform TEXT NOT NULL CHECK (platform IN (
    'instagram', 'behance', 'whatsapp', 'facebook', 'linkedin',
    'x', 'youtube', 'tiktok', 'website', 'telegram',
    'pinterest', 'dribbble', 'github', 'other'
  )),
  url TEXT NOT NULL CHECK (url ~* '^https?://'),
  label TEXT,
  link_kind TEXT NOT NULL DEFAULT 'social' CHECK (link_kind IN (
    'social', 'post', 'project_showcase', 'website', 'video',
    'channel', 'article', 'case_study', 'other'
  )),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_content_social_links_updated_at ON public.content_social_links;
CREATE TRIGGER trg_content_social_links_updated_at
  BEFORE UPDATE ON public.content_social_links
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_content_social_links_entity
  ON public.content_social_links (entity_type, entity_id, display_order);

CREATE INDEX IF NOT EXISTS idx_content_social_links_platform
  ON public.content_social_links (platform);

CREATE INDEX IF NOT EXISTS idx_content_social_links_active
  ON public.content_social_links (is_active, entity_type, entity_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_content_social_links_entity_platform_url
  ON public.content_social_links (entity_type, entity_id, platform, lower(url));

-- ----------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.content_social_links ENABLE ROW LEVEL SECURITY;

-- Public can ONLY read active links (never inactive/draft links)
DROP POLICY IF EXISTS "Public read active content social links" ON public.content_social_links;
CREATE POLICY "Public read active content social links"
  ON public.content_social_links
  FOR SELECT
  TO anon, authenticated
  USING (
    is_active = true
    AND (
      (entity_type = 'service' AND EXISTS (
        SELECT 1 FROM public.services s
        WHERE (s.id::text = entity_id OR s.slug = entity_id) AND s.is_active = true
      ))
      OR (entity_type = 'team_member' AND EXISTS (
        SELECT 1 FROM public.team_members tm
        WHERE (tm.id::text = entity_id OR tm.slug = entity_id) AND tm.is_public = true
      ))
      OR entity_type IN ('article', 'post', 'partner', 'project', 'reel')
    )
  );

-- Admin full access (relies on existing RBAC helper public.is_admin() from migration 002/011)
DROP POLICY IF EXISTS "Admins manage content social links" ON public.content_social_links;
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'is_admin'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY "Admins manage content social links"
        ON public.content_social_links
        FOR ALL
        TO authenticated
        USING (public.is_admin())
        WITH CHECK (public.is_admin());
    $policy$;
  END IF;
END $$;

-- Service role always bypasses RLS by design in Supabase.
-- Note on service_requests: existing RLS from migration 002/011 governs reads
-- strictly to authorized admins; public submissions go through Express backend
-- validation + rate-limiting + idempotency checks.

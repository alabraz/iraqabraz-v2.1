-- ============================================================================
-- Migration 015: Portfolio, Projects, Brand Identity Library & Partners System
-- Strictly additive & idempotent on top of Migrations 001 through 014.
-- Extends existing public.projects (no duplicate projects table) and creates:
--   1. public.portfolio_clients   (public partners & clients logo wall, decoupled from private CRM auth customers)
--   2. public.brand_identities    (brand identity showcases linked to client/project)
--   3. public.portfolio_assets    (unified public/internal file registry)
-- Storage buckets:
--   - portfolio-public   (PUBLIC read: published logos, screenshots, mockups, public guidelines)
--   - portfolio-internal (PRIVATE: zero anon access, source AI/EPS/ZIP & unpublished files)
-- ============================================================================

-- 1. Public Partners & Clients Directory (decoupled from private CRM customers PII)
CREATE TABLE IF NOT EXISTS public.portfolio_clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL DEFAULT '',
  slug TEXT NOT NULL UNIQUE,
  logo_url TEXT NOT NULL DEFAULT '',
  business_activity_ar TEXT NOT NULL DEFAULT '',
  business_activity_en TEXT NOT NULL DEFAULT '',
  industry TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT '',
  relationship_type TEXT NOT NULL DEFAULT 'service_client' CHECK (
    relationship_type IN (
      'permanent_client',
      'business_partner',
      'strategic_partner',
      'service_client',
      'previous_client'
    )
  ),
  relationship_status TEXT NOT NULL DEFAULT 'active' CHECK (
    relationship_status IN ('active', 'paused', 'previous')
  ),
  cooperation_start_date DATE,
  services_delivered JSONB NOT NULL DEFAULT '[]'::jsonb,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_public BOOLEAN NOT NULL DEFAULT true,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_portfolio_clients_public_order
  ON public.portfolio_clients (is_public, is_archived, display_order, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_portfolio_clients_rel
  ON public.portfolio_clients (relationship_type, relationship_status);

DROP TRIGGER IF EXISTS trg_portfolio_clients_updated_at ON public.portfolio_clients;
CREATE TRIGGER trg_portfolio_clients_updated_at
  BEFORE UPDATE ON public.portfolio_clients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.portfolio_clients ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.portfolio_clients FROM PUBLIC;
GRANT SELECT ON TABLE public.portfolio_clients TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.portfolio_clients TO authenticated;
GRANT ALL ON TABLE public.portfolio_clients TO service_role;

DROP POLICY IF EXISTS "portfolio_clients_public_select" ON public.portfolio_clients;
CREATE POLICY "portfolio_clients_public_select"
  ON public.portfolio_clients
  FOR SELECT TO anon, authenticated
  USING (
    (is_public = true AND is_archived = false)
    OR public.is_admin_or_super()
  );

DROP POLICY IF EXISTS "portfolio_clients_admin_manage" ON public.portfolio_clients;
CREATE POLICY "portfolio_clients_admin_manage"
  ON public.portfolio_clients
  FOR ALL TO authenticated
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

-- 2. Extend existing public.projects with full Case Study, Lifecycle & SEO fields
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS partner_client_id UUID REFERENCES public.portfolio_clients(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS project_status TEXT NOT NULL DEFAULT 'completed',
  ADD COLUMN IF NOT EXISTS business_activity_ar TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS business_activity_en TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS preview_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS live_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS work_stages JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS brand_identity_id UUID,
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS seo_title_ar TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS seo_title_en TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS seo_description_ar TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS seo_description_en TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS og_image_url TEXT NOT NULL DEFAULT '';

DO $$ BEGIN
  ALTER TABLE public.projects
    ADD CONSTRAINT chk_projects_lifecycle_status
    CHECK (project_status IN ('completed', 'in_development', 'under_maintenance', 'ongoing', 'internal_flagship'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_projects_partner_client ON public.projects (partner_client_id);
CREATE INDEX IF NOT EXISTS idx_projects_public_featured ON public.projects (is_published, is_archived, is_featured, display_order);

-- Tighten projects SELECT so archived items are hidden from public visitors
DROP POLICY IF EXISTS "projects_select_policy" ON public.projects;
CREATE POLICY "projects_select_policy" ON public.projects
  FOR SELECT TO anon, authenticated
  USING (
    (is_published = true AND COALESCE(is_archived, false) = false)
    OR public.is_admin_or_super()
  );

-- 3. Brand Identity Library
CREATE TABLE IF NOT EXISTS public.brand_identities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.portfolio_clients(id) ON DELETE SET NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  brand_name_ar TEXT NOT NULL,
  brand_name_en TEXT NOT NULL DEFAULT '',
  slug TEXT NOT NULL UNIQUE,
  primary_logo_url TEXT NOT NULL DEFAULT '',
  logo_variations JSONB NOT NULL DEFAULT '[]'::jsonb,
  color_palette JSONB NOT NULL DEFAULT '[]'::jsonb,
  typography JSONB NOT NULL DEFAULT '[]'::jsonb,
  usage_patterns_ar TEXT NOT NULL DEFAULT '',
  usage_patterns_en TEXT NOT NULL DEFAULT '',
  guidelines_pdf_url TEXT NOT NULL DEFAULT '',
  mockup_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  design_date DATE,
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_public BOOLEAN NOT NULL DEFAULT true,
  is_archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_brand_identities_client ON public.brand_identities (client_id);
CREATE INDEX IF NOT EXISTS idx_brand_identities_project ON public.brand_identities (project_id);
CREATE INDEX IF NOT EXISTS idx_brand_identities_public ON public.brand_identities (is_public, is_archived, display_order);

DROP TRIGGER IF EXISTS trg_brand_identities_updated_at ON public.brand_identities;
CREATE TRIGGER trg_brand_identities_updated_at
  BEFORE UPDATE ON public.brand_identities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.brand_identities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.brand_identities FROM PUBLIC;
GRANT SELECT ON TABLE public.brand_identities TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.brand_identities TO authenticated;
GRANT ALL ON TABLE public.brand_identities TO service_role;

DROP POLICY IF EXISTS "brand_identities_public_select" ON public.brand_identities;
CREATE POLICY "brand_identities_public_select"
  ON public.brand_identities
  FOR SELECT TO anon, authenticated
  USING (
    (is_public = true AND is_archived = false)
    OR public.is_admin_or_super()
  );

DROP POLICY IF EXISTS "brand_identities_admin_manage" ON public.brand_identities;
CREATE POLICY "brand_identities_admin_manage"
  ON public.brand_identities
  FOR ALL TO authenticated
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

-- Add optional FK from projects.brand_identity_id -> brand_identities(id)
DO $$ BEGIN
  ALTER TABLE public.projects
    ADD CONSTRAINT fk_projects_brand_identity
    FOREIGN KEY (brand_identity_id) REFERENCES public.brand_identities(id) ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 4. Unified Portfolio Assets Registry (Public vs Internal strictly separated)
CREATE TABLE IF NOT EXISTS public.portfolio_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.portfolio_clients(id) ON DELETE SET NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  brand_identity_id UUID REFERENCES public.brand_identities(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  file_category TEXT NOT NULL DEFAULT 'document' CHECK (
    file_category IN ('logo', 'guideline', 'mockup', 'screenshot', 'source', 'archive', 'document')
  ),
  visibility TEXT NOT NULL DEFAULT 'internal' CHECK (visibility IN ('public', 'internal')),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_portfolio_assets_links
  ON public.portfolio_assets (visibility, project_id, client_id, brand_identity_id, display_order);

ALTER TABLE public.portfolio_assets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.portfolio_assets FROM PUBLIC;
GRANT SELECT ON TABLE public.portfolio_assets TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.portfolio_assets TO authenticated;
GRANT ALL ON TABLE public.portfolio_assets TO service_role;

DROP POLICY IF EXISTS "portfolio_assets_public_select" ON public.portfolio_assets;
CREATE POLICY "portfolio_assets_public_select"
  ON public.portfolio_assets
  FOR SELECT TO anon, authenticated
  USING (
    visibility = 'public'
    OR public.is_admin_or_super()
  );

DROP POLICY IF EXISTS "portfolio_assets_admin_manage" ON public.portfolio_assets;
CREATE POLICY "portfolio_assets_admin_manage"
  ON public.portfolio_assets
  FOR ALL TO authenticated
  USING (public.is_admin_or_super())
  WITH CHECK (public.is_admin_or_super());

-- 5. Storage Buckets: Public Portfolio Assets vs Private Internal Assets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'portfolio-public',
    'portfolio-public',
    true,
    15728640,
    ARRAY[
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/svg+xml',
      'application/pdf'
    ]
  ),
  (
    'portfolio-internal',
    'portfolio-internal',
    false,
    26214400,
    ARRAY[
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/svg+xml',
      'application/postscript',
      'application/illustrator',
      'application/zip',
      'application/x-zip-compressed',
      'application/octet-stream'
    ]
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public bucket: anyone can read published assets; only ADMIN/SUPER_ADMIN can write/delete
DROP POLICY IF EXISTS "portfolio_public_read" ON storage.objects;
CREATE POLICY "portfolio_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'portfolio-public');

DROP POLICY IF EXISTS "portfolio_public_admin_manage" ON storage.objects;
CREATE POLICY "portfolio_public_admin_manage" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'portfolio-public' AND public.is_admin_or_super())
  WITH CHECK (bucket_id = 'portfolio-public' AND public.is_admin_or_super());

-- Private internal bucket: strictly zero anon or TEAM_MEMBER access; ADMIN/SUPER_ADMIN only
DROP POLICY IF EXISTS "portfolio_internal_admin_only" ON storage.objects;
CREATE POLICY "portfolio_internal_admin_only" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'portfolio-internal' AND public.is_admin_or_super())
  WITH CHECK (bucket_id = 'portfolio-internal' AND public.is_admin_or_super());

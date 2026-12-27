-- Migration 016: ABRAZ Complete Business Data Architecture
-- Additive only: ZERO DROP, ZERO TRUNCATE, preserves all existing records.
-- Adds normalized service_categories, service_deliverables, service_faqs,
-- methodology_stages, methodology_deliverables, project_services,
-- content_categories, articles, digital_products, data_audit_logs,
-- and segmented Storage buckets (public-assets, project-previews, client-logos,
-- brand-identities, internal-documents [PRIVATE]).

-- 1. Service Categories
CREATE TABLE IF NOT EXISTS public.service_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'Briefcase',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Extend existing public.services (non-destructive)
ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES public.service_categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS category_slug TEXT,
  ADD COLUMN IF NOT EXISTS business_problems_ar TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS business_problems_en TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS proposed_solutions_ar TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS proposed_solutions_en TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS target_audience_ar TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS target_audience_en TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS requirements_ar TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS requirements_en TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS technologies TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS gallery_urls TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS related_project_ids TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS implementation_stage_ids TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS publication_status TEXT NOT NULL DEFAULT 'published'
    CHECK (publication_status IN ('draft', 'published', 'archived')),
  ADD COLUMN IF NOT EXISTS seo_title_ar TEXT,
  ADD COLUMN IF NOT EXISTS seo_title_en TEXT,
  ADD COLUMN IF NOT EXISTS seo_description_ar TEXT,
  ADD COLUMN IF NOT EXISTS seo_description_en TEXT,
  ADD COLUMN IF NOT EXISTS og_image_url TEXT,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_services_pub_status ON public.services(publication_status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_services_category_id ON public.services(category_id);

-- 3. Service Deliverables (normalized)
CREATE TABLE IF NOT EXISTS public.service_deliverables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_service_deliverables_srv ON public.service_deliverables(service_id);

-- 4. Service FAQs (normalized)
CREATE TABLE IF NOT EXISTS public.service_faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  question_ar TEXT NOT NULL,
  question_en TEXT NOT NULL DEFAULT '',
  answer_ar TEXT NOT NULL,
  answer_en TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_service_faqs_srv ON public.service_faqs(service_id);

-- 5. Methodology Stages (dynamic "From Strategy to Execution")
CREATE TABLE IF NOT EXISTS public.methodology_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_number TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  goal_ar TEXT NOT NULL DEFAULT '',
  goal_en TEXT NOT NULL DEFAULT '',
  activities_ar TEXT[] NOT NULL DEFAULT '{}',
  activities_en TEXT[] NOT NULL DEFAULT '{}',
  inputs_ar TEXT[] NOT NULL DEFAULT '{}',
  inputs_en TEXT[] NOT NULL DEFAULT '{}',
  linked_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  estimated_duration_ar TEXT,
  estimated_duration_en TEXT,
  previous_stage_id UUID REFERENCES public.methodology_stages(id) ON DELETE SET NULL,
  next_stage_id UUID REFERENCES public.methodology_stages(id) ON DELETE SET NULL,
  icon TEXT NOT NULL DEFAULT 'Compass',
  image_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_methodology_order ON public.methodology_stages(display_order) WHERE deleted_at IS NULL;

-- 6. Methodology Deliverables (normalized)
CREATE TABLE IF NOT EXISTS public.methodology_deliverables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stage_id UUID NOT NULL REFERENCES public.methodology_stages(id) ON DELETE CASCADE,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_methodology_deliverables_stage ON public.methodology_deliverables(stage_id);

-- 7. Project ↔ Services Junction (Many-to-Many)
CREATE TABLE IF NOT EXISTS public.project_services (
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  role_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (project_id, service_id)
);

-- 8. Content Categories & Articles (Insights)
CREATE TABLE IF NOT EXISTS public.content_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  category_id UUID REFERENCES public.content_categories(id) ON DELETE SET NULL,
  author_member_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  excerpt_ar TEXT NOT NULL DEFAULT '',
  excerpt_en TEXT NOT NULL DEFAULT '',
  content_ar TEXT NOT NULL DEFAULT '',
  content_en TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  reading_time_minutes INTEGER NOT NULL DEFAULT 4,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  scheduled_publish_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  seo_title_ar TEXT,
  seo_title_en TEXT,
  seo_description_ar TEXT,
  seo_description_en TEXT,
  og_image_url TEXT,
  revisions JSONB NOT NULL DEFAULT '[]'::jsonb,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_articles_status_pub ON public.articles(status, published_at DESC) WHERE deleted_at IS NULL;

-- 9. Digital Products
CREATE TABLE IF NOT EXISTS public.digital_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'template',
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  short_desc_ar TEXT NOT NULL DEFAULT '',
  short_desc_en TEXT NOT NULL DEFAULT '',
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  features_ar TEXT[] NOT NULL DEFAULT '{}',
  features_en TEXT[] NOT NULL DEFAULT '{}',
  format TEXT NOT NULL DEFAULT 'PDF',
  price_usd NUMERIC(12, 2),
  price_iqd NUMERIC(14, 0),
  cover_image_url TEXT,
  download_url TEXT,
  is_public_download BOOLEAN NOT NULL DEFAULT false,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  display_order INTEGER NOT NULL DEFAULT 0,
  seo_title_ar TEXT,
  seo_title_en TEXT,
  seo_description_ar TEXT,
  seo_description_en TEXT,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. Structured Data Audit Logs
CREATE TABLE IF NOT EXISTS public.data_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  actor TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  diff_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_data_audit_entity ON public.data_audit_logs(entity_type, entity_id, created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.service_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.methodology_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.methodology_deliverables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.digital_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_audit_logs ENABLE ROW LEVEL SECURITY;

-- Public Read Policies (Published + Non-Deleted only)
DROP POLICY IF EXISTS "public_read_service_categories" ON public.service_categories;
CREATE POLICY "public_read_service_categories" ON public.service_categories
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "public_read_service_deliverables" ON public.service_deliverables;
CREATE POLICY "public_read_service_deliverables" ON public.service_deliverables
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.services s WHERE s.id = service_id AND s.publication_status = 'published' AND s.deleted_at IS NULL));

DROP POLICY IF EXISTS "public_read_service_faqs" ON public.service_faqs;
CREATE POLICY "public_read_service_faqs" ON public.service_faqs
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.services s WHERE s.id = service_id AND s.publication_status = 'published' AND s.deleted_at IS NULL));

DROP POLICY IF EXISTS "public_read_methodology_stages" ON public.methodology_stages;
CREATE POLICY "public_read_methodology_stages" ON public.methodology_stages
  FOR SELECT USING (status = 'published' AND deleted_at IS NULL);

DROP POLICY IF EXISTS "public_read_methodology_deliverables" ON public.methodology_deliverables;
CREATE POLICY "public_read_methodology_deliverables" ON public.methodology_deliverables
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.methodology_stages m WHERE m.id = stage_id AND m.status = 'published' AND m.deleted_at IS NULL));

DROP POLICY IF EXISTS "public_read_content_categories" ON public.content_categories;
CREATE POLICY "public_read_content_categories" ON public.content_categories
  FOR SELECT USING (is_active = true);

DROP POLICY IF EXISTS "public_read_articles" ON public.articles;
CREATE POLICY "public_read_articles" ON public.articles
  FOR SELECT USING (status = 'published' AND deleted_at IS NULL AND (scheduled_publish_at IS NULL OR scheduled_publish_at <= now()));

DROP POLICY IF EXISTS "public_read_digital_products" ON public.digital_products;
CREATE POLICY "public_read_digital_products" ON public.digital_products
  FOR SELECT USING (status = 'published' AND deleted_at IS NULL);

-- Admin Write Policies (is_admin_or_super() — TEAM_MEMBER blocked automatically)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'service_categories','service_deliverables','service_faqs',
    'methodology_stages','methodology_deliverables','project_services',
    'content_categories','articles','digital_products','data_audit_logs'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "admin_all_%s" ON public.%I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "admin_all_%s" ON public.%I FOR ALL USING (public.is_admin_or_super()) WITH CHECK (public.is_admin_or_super());', tbl, tbl);
  END LOOP;
END $$;

-- Segmented Storage Buckets (internal-documents strictly PRIVATE)
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('public-assets', 'public-assets', true),
  ('project-previews', 'project-previews', true),
  ('client-logos', 'client-logos', true),
  ('brand-identities', 'brand-identities', true),
  ('internal-documents', 'internal-documents', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "internal_docs_admin_only" ON storage.objects;
CREATE POLICY "internal_docs_admin_only" ON storage.objects
  FOR ALL USING (bucket_id = 'internal-documents' AND public.is_admin_or_super())
  WITH CHECK (bucket_id = 'internal-documents' AND public.is_admin_or_super());

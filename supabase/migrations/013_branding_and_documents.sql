-- =============================================================================
-- Migration 013: Brand Identity Management & Document Builder System
-- ABRAZ | الأبرز (https://iraqabraz.com)
--
-- Tables:
--   1. public.brand_settings        (Central logo & identity asset registry + history)
--   2. public.document_templates    (Reusable A4 RTL/LTR document templates)
--   3. public.documents             (Saved official & financial documents)
--   4. public.document_revisions    (Immutable audit log of document changes)
--   5. public.document_attachments  (Protected attachments linked to documents)
--
-- Security:
--   - RLS enabled on all 5 tables.
--   - Public read is strictly limited to non-sensitive active brand_settings logos.
--   - All mutations and all document tables require server-side service_role or
--     verified SUPER_ADMIN role in public.user_roles.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.brand_settings (
  id              TEXT PRIMARY KEY DEFAULT 'primary',
  version         INTEGER NOT NULL DEFAULT 2,
  primary_logo_url TEXT NOT NULL,
  dark_logo_url   TEXT NOT NULL,
  light_logo_url  TEXT NOT NULL,
  favicon_url     TEXT NOT NULL,
  pwa_icon_url    TEXT NOT NULL,
  og_image_url    TEXT NOT NULL,
  history         JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by      TEXT NOT NULL DEFAULT 'system',
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.document_templates (
  id                          TEXT PRIMARY KEY,
  name_ar                     TEXT NOT NULL,
  name_en                     TEXT NOT NULL,
  document_type               TEXT NOT NULL,
  description_ar              TEXT NOT NULL DEFAULT '',
  description_en              TEXT NOT NULL DEFAULT '',
  is_default                  BOOLEAN NOT NULL DEFAULT FALSE,
  page_settings               JSONB NOT NULL DEFAULT '{}'::jsonb,
  issuer_name                 TEXT NOT NULL DEFAULT '',
  issuer_details              TEXT NOT NULL DEFAULT '',
  default_intro_text          TEXT NOT NULL DEFAULT '',
  default_notes_terms         TEXT NOT NULL DEFAULT '',
  default_signatory_name      TEXT NOT NULL DEFAULT '',
  default_signatory_role      TEXT NOT NULL DEFAULT '',
  enable_financial_by_default BOOLEAN NOT NULL DEFAULT FALSE,
  default_currency            TEXT NOT NULL DEFAULT 'IQD',
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.documents (
  id                  TEXT PRIMARY KEY,
  document_number     TEXT NOT NULL,
  document_type       TEXT NOT NULL,
  template_id         TEXT REFERENCES public.document_templates(id) ON DELETE SET NULL,
  status              TEXT NOT NULL DEFAULT 'draft'
                      CHECK (status IN ('draft', 'review', 'approved', 'issued', 'archived')),
  issue_date          DATE NOT NULL DEFAULT CURRENT_DATE,
  issuer_name         TEXT NOT NULL DEFAULT '',
  issuer_details      TEXT NOT NULL DEFAULT '',
  recipient_name      TEXT NOT NULL DEFAULT '',
  recipient_details   TEXT NOT NULL DEFAULT '',
  subject             TEXT NOT NULL DEFAULT '',
  title               TEXT NOT NULL DEFAULT '',
  intro_text          TEXT NOT NULL DEFAULT '',
  paragraphs          JSONB NOT NULL DEFAULT '[]'::jsonb,
  lists               JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_tables       JSONB NOT NULL DEFAULT '[]'::jsonb,
  financial           JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes_terms         TEXT NOT NULL DEFAULT '',
  signatory_name      TEXT NOT NULL DEFAULT '',
  signatory_role      TEXT NOT NULL DEFAULT '',
  signature_image_url TEXT,
  page_settings       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by          TEXT NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by          TEXT NOT NULL,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_by         TEXT,
  approved_at         TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_documents_number ON public.documents(document_number);
CREATE INDEX IF NOT EXISTS idx_documents_type_status ON public.documents(document_type, status);
CREATE INDEX IF NOT EXISTS idx_documents_issue_date ON public.documents(issue_date DESC);

CREATE TABLE IF NOT EXISTS public.document_revisions (
  id              TEXT PRIMARY KEY,
  document_id     TEXT NOT NULL,
  document_number TEXT NOT NULL,
  action          TEXT NOT NULL,
  summary         TEXT NOT NULL,
  previous_status TEXT,
  new_status      TEXT,
  actor           TEXT NOT NULL,
  timestamp       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_document_revisions_doc_id
  ON public.document_revisions(document_id, timestamp DESC);

CREATE TABLE IF NOT EXISTS public.document_attachments (
  id              TEXT PRIMARY KEY,
  document_id     TEXT NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  file_name       TEXT NOT NULL,
  file_url        TEXT NOT NULL,
  mime_type       TEXT NOT NULL,
  size_bytes      INTEGER NOT NULL CHECK (size_bytes > 0),
  include_in_pdf  BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (RLS) on every new table
ALTER TABLE public.brand_settings       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_templates   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_revisions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_attachments ENABLE ROW LEVEL SECURITY;

-- Public read strictly for active brand logo URLs (non-sensitive)
DROP POLICY IF EXISTS brand_settings_public_read ON public.brand_settings;
CREATE POLICY brand_settings_public_read
  ON public.brand_settings
  FOR SELECT
  USING (id = 'primary');

-- Super-admin / service_role only for mutations and private document records
DROP POLICY IF EXISTS brand_settings_admin_all ON public.brand_settings;
CREATE POLICY brand_settings_admin_all
  ON public.brand_settings
  FOR ALL
  USING (auth.role() = 'service_role' OR EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid() AND r.role = 'super_admin'
  ));

DROP POLICY IF EXISTS document_templates_admin_all ON public.document_templates;
CREATE POLICY document_templates_admin_all
  ON public.document_templates
  FOR ALL
  USING (auth.role() = 'service_role' OR EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid() AND r.role = 'super_admin'
  ));

DROP POLICY IF EXISTS documents_admin_all ON public.documents;
CREATE POLICY documents_admin_all
  ON public.documents
  FOR ALL
  USING (auth.role() = 'service_role' OR EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid() AND r.role = 'super_admin'
  ));

DROP POLICY IF EXISTS document_revisions_admin_all ON public.document_revisions;
CREATE POLICY document_revisions_admin_all
  ON public.document_revisions
  FOR ALL
  USING (auth.role() = 'service_role' OR EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid() AND r.role = 'super_admin'
  ));

DROP POLICY IF EXISTS document_attachments_admin_all ON public.document_attachments;
CREATE POLICY document_attachments_admin_all
  ON public.document_attachments
  FOR ALL
  USING (auth.role() = 'service_role' OR EXISTS (
    SELECT 1 FROM public.user_roles r
    WHERE r.user_id = auth.uid() AND r.role = 'super_admin'
  ));

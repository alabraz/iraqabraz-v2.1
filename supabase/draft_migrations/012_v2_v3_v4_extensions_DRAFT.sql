-- DRAFT MIGRATION — REQUIRES EXPLICIT ADMINISTRATOR REVIEW BEFORE APPLYING TO SUPABASE
-- Additive schema extensions for ABRAZ+ V2 (Voice & Media Metadata), V3 (Social Registry,
-- Dynamic Forms, Document Templates, RBAC Governance Matrix), and V4 (Cookie Banner CMS,
-- Consent Change History, and Data Subject Privacy Requests).
-- Safe: Does NOT alter or weaken existing 001..011 tables or SUPER_ADMIN RLS policies.

-- 1. Expandable Social Media Platform Registry
CREATE TABLE IF NOT EXISTS public.abraz_social_platforms (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  icon_kind TEXT NOT NULL DEFAULT 'builtin',
  icon_value TEXT NOT NULL DEFAULT 'Globe',
  custom_svg TEXT,
  base_url_prefix TEXT,
  placeholder TEXT,
  default_link_type TEXT NOT NULL DEFAULT 'social',
  is_built_in BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Dynamic Form Definitions (Service Request / Contact / Join Us)
CREATE TABLE IF NOT EXISTS public.abraz_dynamic_forms (
  form_id TEXT PRIMARY KEY,
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Document Print & Export Templates
CREATE TABLE IF NOT EXISTS public.abraz_document_templates (
  id TEXT PRIMARY KEY,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Governance RBAC Role Definitions (Descriptive / Policy Matrix synced with SUPER_ADMIN perimeter)
CREATE TABLE IF NOT EXISTS public.abraz_rbac_roles (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description_ar TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Cookie Banner CMS Settings
CREATE TABLE IF NOT EXISTS public.abraz_cookie_banner_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Visitor Consent Change Audit History
CREATE TABLE IF NOT EXISTS public.abraz_consent_history (
  id TEXT PRIMARY KEY,
  visitor_id TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  categories JSONB NOT NULL DEFAULT '{}'::jsonb,
  policy_version TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_consent_history_visitor_id ON public.abraz_consent_history (visitor_id, recorded_at DESC);

-- 7. Data Subject Privacy Requests (Access, Correction, Deletion)
CREATE TABLE IF NOT EXISTS public.abraz_privacy_requests (
  id TEXT PRIMARY KEY,
  request_number TEXT NOT NULL UNIQUE,
  request_type TEXT NOT NULL CHECK (request_type IN ('access', 'correction', 'deletion')),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  visitor_id TEXT,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'fulfilled', 'rejected')),
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

-- 8. Tokenized Shared Media Reference Map (Audio Voice Notes / Share Links)
CREATE TABLE IF NOT EXISTS public.abraz_shared_media_tokens (
  token TEXT PRIMARY KEY,
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS strictly on all new tables (Service-role / Authenticated SUPER_ADMIN only for private records)
ALTER TABLE public.abraz_social_platforms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abraz_dynamic_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abraz_document_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abraz_rbac_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abraz_cookie_banner_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abraz_consent_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abraz_privacy_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.abraz_shared_media_tokens ENABLE ROW LEVEL SECURITY;

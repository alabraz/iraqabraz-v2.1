-- ============================================================================
-- ABRAZ+ Business Management System — Migration 001: Core Schema & Indexes
-- Target: Supabase PostgreSQL (https://iraqabraz.com/)
-- Idempotent & safely re-runnable. Contains ZERO mock/sample rows.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. ENUM TYPES (Idempotent Creation)
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM (
    'SUPER_ADMIN',
    'ADMIN',
    'MANAGER',
    'TEAM_MEMBER',
    'CLIENT'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.customer_type AS ENUM (
    'Individual',
    'Company',
    'Organization',
    'Online Store',
    'Other'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.customer_status AS ENUM (
    'active',
    'lead',
    'archived'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.service_request_status AS ENUM (
    'New',
    'Under Review',
    'Contacted',
    'Quotation Sent',
    'Approved',
    'In Progress',
    'Completed',
    'Rejected',
    'Cancelled'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.request_priority AS ENUM (
    'low',
    'medium',
    'high',
    'urgent'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.employment_type AS ENUM (
    'Full-time',
    'Part-time',
    'Freelancer',
    'Contractor',
    'Intern',
    'Volunteer'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.team_application_status AS ENUM (
    'New',
    'Under Review',
    'Shortlisted',
    'Interview',
    'Accepted',
    'Rejected'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.team_membership_status AS ENUM (
    'active',
    'suspended',
    'archived'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.project_status AS ENUM (
    'planning',
    'in_progress',
    'review',
    'completed',
    'on_hold',
    'archived'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.document_visibility AS ENUM (
    'public',
    'team',
    'admin'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ----------------------------------------------------------------------------
-- 2. SHARED TRIGGER FUNCTIONS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.updated_at = pg_catalog.now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 3. IDENTITY & RBAC TABLES (profiles, user_roles)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  full_name_ar TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  phone TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'ar' CHECK (preferred_language IN ('ar', 'en')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles (lower(email));
CREATE INDEX IF NOT EXISTS idx_profiles_active ON public.profiles (is_active);

-- Authoritative RBAC table: roles are NEVER stored in user-editable profile fields
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'TEAM_MEMBER',
  assigned_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_user_roles_user_role UNIQUE (user_id, role)
);

DROP TRIGGER IF EXISTS trg_user_roles_updated_at ON public.user_roles;
CREATE TRIGGER trg_user_roles_updated_at
  BEFORE UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles (user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_role ON public.user_roles (role);

-- Auto-create profile row when a Supabase Auth user is created/invited
-- (Deliberately does NOT grant any elevated role automatically)
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(pg_catalog.btrim(NEW.email), ''), NEW.id::text || '@no-email.local'),
    COALESCE(NEW.raw_user_meta_data->>'full_name', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 4. CRM: CUSTOMERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  company_name TEXT,
  customer_type public.customer_type NOT NULL DEFAULT 'Individual',
  email TEXT,
  phone TEXT,
  whatsapp TEXT,
  country TEXT DEFAULT 'Iraq',
  city TEXT,
  address TEXT,
  website TEXT,
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  industry TEXT,
  source TEXT NOT NULL DEFAULT 'website',
  notes TEXT DEFAULT '',
  status public.customer_status NOT NULL DEFAULT 'lead',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_customers_updated_at ON public.customers;
CREATE TRIGGER trg_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_customers_user_id ON public.customers (user_id);
CREATE INDEX IF NOT EXISTS idx_customers_email ON public.customers (lower(email));
CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers (phone);
CREATE INDEX IF NOT EXISTS idx_customers_company_name ON public.customers (company_name);
CREATE INDEX IF NOT EXISTS idx_customers_status ON public.customers (status);
CREATE INDEX IF NOT EXISTS idx_customers_type ON public.customers (customer_type);
CREATE INDEX IF NOT EXISTS idx_customers_created_at ON public.customers (created_at DESC);

-- ----------------------------------------------------------------------------
-- 5. SERVICES CATALOG
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_name TEXT NOT NULL,
  service_name_ar TEXT DEFAULT '',
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'general',
  short_description TEXT DEFAULT '',
  short_description_ar TEXT DEFAULT '',
  detailed_description TEXT DEFAULT '',
  detailed_description_ar TEXT DEFAULT '',
  image TEXT,
  starting_price NUMERIC(12, 2),
  currency TEXT NOT NULL DEFAULT 'USD',
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_services_updated_at ON public.services;
CREATE TRIGGER trg_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_services_active_order ON public.services (is_active, display_order);
CREATE INDEX IF NOT EXISTS idx_services_category ON public.services (category);

-- ----------------------------------------------------------------------------
-- 6. TEAM MEMBERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  full_name_ar TEXT DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  whatsapp TEXT,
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_team_members_updated_at ON public.team_members;
CREATE TRIGGER trg_team_members_updated_at
  BEFORE UPDATE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_team_members_user_id ON public.team_members (user_id);
CREATE INDEX IF NOT EXISTS idx_team_members_status_public ON public.team_members (membership_status, is_public, display_order);
CREATE INDEX IF NOT EXISTS idx_team_members_specialization ON public.team_members (specialization);

-- ----------------------------------------------------------------------------
-- 7. SERVICE REQUESTS & STATUS HISTORY
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.service_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
  assigned_to UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  requester_name TEXT NOT NULL,
  requester_company TEXT,
  requester_email TEXT NOT NULL,
  requester_phone TEXT NOT NULL,
  requester_whatsapp TEXT,
  requester_country TEXT,
  requester_city TEXT,
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  service_category TEXT NOT NULL DEFAULT '',
  project_title TEXT NOT NULL,
  project_description TEXT NOT NULL DEFAULT '',
  budget_range TEXT,
  expected_deadline DATE,
  preferred_contact_method TEXT NOT NULL DEFAULT 'whatsapp' CHECK (preferred_contact_method IN ('whatsapp', 'email', 'phone')),
  dynamic_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  source TEXT NOT NULL DEFAULT 'website',
  priority public.request_priority NOT NULL DEFAULT 'medium',
  status public.service_request_status NOT NULL DEFAULT 'New',
  internal_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_service_requests_updated_at ON public.service_requests;
CREATE TRIGGER trg_service_requests_updated_at
  BEFORE UPDATE ON public.service_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_service_requests_customer_id ON public.service_requests (customer_id);
CREATE INDEX IF NOT EXISTS idx_service_requests_service_id ON public.service_requests (service_id);
CREATE INDEX IF NOT EXISTS idx_service_requests_assigned_to ON public.service_requests (assigned_to);
CREATE INDEX IF NOT EXISTS idx_service_requests_status ON public.service_requests (status);
CREATE INDEX IF NOT EXISTS idx_service_requests_priority ON public.service_requests (priority);
CREATE INDEX IF NOT EXISTS idx_service_requests_created_at ON public.service_requests (created_at DESC);

CREATE TABLE IF NOT EXISTS public.service_request_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_request_id UUID NOT NULL REFERENCES public.service_requests(id) ON DELETE CASCADE,
  previous_status public.service_request_status,
  new_status public.service_request_status NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sr_history_request_id ON public.service_request_status_history (service_request_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. TEAM APPLICATIONS (RECRUITMENT)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.team_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  full_name_ar TEXT DEFAULT '',
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp TEXT,
  country TEXT DEFAULT 'Iraq',
  city TEXT,
  marital_status TEXT,
  profile_photo TEXT,
  professional_title TEXT NOT NULL DEFAULT '',
  specialization TEXT NOT NULL DEFAULT '',
  experience_years NUMERIC(4, 1) NOT NULL DEFAULT 0,
  employment_type public.employment_type NOT NULL DEFAULT 'Full-time',
  education TEXT DEFAULT '',
  qualifications TEXT DEFAULT '',
  previous_work_summary TEXT DEFAULT '',
  skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  languages JSONB NOT NULL DEFAULT '[]'::jsonb,
  linkedin_url TEXT,
  github_url TEXT,
  instagram_url TEXT,
  portfolio_url TEXT,
  social_links JSONB NOT NULL DEFAULT '{}'::jsonb,
  resume_file TEXT,
  cover_letter TEXT DEFAULT '',
  expected_salary TEXT,
  availability TEXT,
  application_status public.team_application_status NOT NULL DEFAULT 'New',
  admin_notes TEXT NOT NULL DEFAULT '',
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  converted_team_member_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_team_applications_updated_at ON public.team_applications;
CREATE TRIGGER trg_team_applications_updated_at
  BEFORE UPDATE ON public.team_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_team_applications_status ON public.team_applications (application_status);
CREATE INDEX IF NOT EXISTS idx_team_applications_email ON public.team_applications (lower(email));
CREATE INDEX IF NOT EXISTS idx_team_applications_specialization ON public.team_applications (specialization);
CREATE INDEX IF NOT EXISTS idx_team_applications_created_at ON public.team_applications (created_at DESC);

-- ----------------------------------------------------------------------------
-- 9. PROJECTS & PROJECT MEMBERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  project_name TEXT NOT NULL,
  project_name_ar TEXT DEFAULT '',
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT '',
  description TEXT DEFAULT '',
  description_ar TEXT DEFAULT '',
  objectives TEXT DEFAULT '',
  objectives_ar TEXT DEFAULT '',
  project_status public.project_status NOT NULL DEFAULT 'planning',
  start_date DATE,
  end_date DATE,
  budget NUMERIC(12, 2),
  currency TEXT NOT NULL DEFAULT 'USD',
  project_image TEXT,
  gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_projects_client_id ON public.projects (client_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON public.projects (project_status);
CREATE INDEX IF NOT EXISTS idx_projects_published_order ON public.projects (is_published, display_order);

CREATE TABLE IF NOT EXISTS public.project_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  team_member_id UUID NOT NULL REFERENCES public.team_members(id) ON DELETE CASCADE,
  project_role TEXT NOT NULL DEFAULT 'contributor',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_project_members_pair UNIQUE (project_id, team_member_id)
);

CREATE INDEX IF NOT EXISTS idx_project_members_project ON public.project_members (project_id);
CREATE INDEX IF NOT EXISTS idx_project_members_member ON public.project_members (team_member_id);

-- ----------------------------------------------------------------------------
-- 10. DOCUMENTS METADATA REGISTRY
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  title_ar TEXT DEFAULT '',
  description TEXT DEFAULT '',
  bucket_name TEXT NOT NULL CHECK (bucket_name IN (
    'team-avatars',
    'team-resumes',
    'customer-attachments',
    'project-assets',
    'company-documents'
  )),
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
  visibility public.document_visibility NOT NULL DEFAULT 'admin',
  entity_type TEXT,
  entity_id UUID,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_documents_bucket_path UNIQUE (bucket_name, storage_path)
);

DROP TRIGGER IF EXISTS trg_documents_updated_at ON public.documents;
CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_documents_visibility ON public.documents (visibility);
CREATE INDEX IF NOT EXISTS idx_documents_entity ON public.documents (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_documents_uploaded_by ON public.documents (uploaded_by);

-- ----------------------------------------------------------------------------
-- 11. NOTIFICATIONS & ACTIVITY LOGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_role public.app_role,
  notification_type TEXT NOT NULL DEFAULT 'system',
  title TEXT NOT NULL,
  title_ar TEXT DEFAULT '',
  message TEXT NOT NULL,
  message_ar TEXT DEFAULT '',
  link_url TEXT,
  entity_type TEXT,
  entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_notifications_recipient_present CHECK (
    recipient_user_id IS NOT NULL OR recipient_role IS NOT NULL
  )
);

CREATE INDEX IF NOT EXISTS idx_notifications_recipient_user ON public.notifications (recipient_user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient_role ON public.notifications (recipient_role, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email TEXT,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  summary TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON public.activity_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON public.activity_logs (actor_user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_entity ON public.activity_logs (entity_type, entity_id);

-- ----------------------------------------------------------------------------
-- 12. CONTACT MESSAGES & COMPANY SETTINGS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read', 'replied', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_contact_messages_updated_at ON public.contact_messages;
CREATE TRIGGER trg_contact_messages_updated_at
  BEFORE UPDATE ON public.contact_messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_contact_messages_status ON public.contact_messages (status, created_at DESC);

CREATE TABLE IF NOT EXISTS public.company_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key TEXT NOT NULL UNIQUE DEFAULT 'primary',
  company_name TEXT NOT NULL DEFAULT 'ABRAZ+',
  company_name_ar TEXT NOT NULL DEFAULT 'أبراز+',
  official_domain TEXT NOT NULL DEFAULT 'https://iraqabraz.com/',
  business_email TEXT NOT NULL DEFAULT 'admin@iraqabraz.com',
  phone TEXT DEFAULT '',
  whatsapp TEXT DEFAULT '',
  country TEXT NOT NULL DEFAULT 'Iraq',
  city TEXT NOT NULL DEFAULT 'Baghdad',
  address TEXT DEFAULT '',
  default_language TEXT NOT NULL DEFAULT 'ar' CHECK (default_language IN ('ar', 'en')),
  default_currency TEXT NOT NULL DEFAULT 'USD',
  social_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  feature_flags JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_company_settings_updated_at ON public.company_settings;
CREATE TRIGGER trg_company_settings_updated_at
  BEFORE UPDATE ON public.company_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

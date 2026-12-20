-- ============================================================================
-- ABRAZ+ Business Management System — Migration 004: Existing Site Modules
-- Preserves existing Courses, Course Enrollments, Digital Library, Systems,
-- Pricing Packages, and Testimonials schemas in normalized PostgreSQL tables.
-- Idempotent & safely re-runnable. Contains ZERO fake rows.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. COURSES & ENROLLMENTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'management',
  title TEXT NOT NULL,
  title_ar TEXT NOT NULL DEFAULT '',
  short_description TEXT DEFAULT '',
  short_description_ar TEXT DEFAULT '',
  description TEXT DEFAULT '',
  description_ar TEXT DEFAULT '',
  instructor_member_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  instructor_name TEXT NOT NULL DEFAULT '',
  instructor_name_ar TEXT DEFAULT '',
  level TEXT DEFAULT 'Applied',
  level_ar TEXT DEFAULT 'تطبيقي',
  duration TEXT DEFAULT '',
  duration_ar TEXT DEFAULT '',
  format TEXT NOT NULL DEFAULT 'live_online' CHECK (format IN ('live_online', 'recorded', 'in_person', 'onsite_baghdad', 'hybrid', 'corporate_workshop')),
  curriculum JSONB NOT NULL DEFAULT '[]'::jsonb,
  curriculum_ar JSONB NOT NULL DEFAULT '[]'::jsonb,
  outcomes JSONB NOT NULL DEFAULT '[]'::jsonb,
  outcomes_ar JSONB NOT NULL DEFAULT '[]'::jsonb,
  price_usd NUMERIC(12, 2),
  price_iqd NUMERIC(14, 0),
  show_price BOOLEAN NOT NULL DEFAULT true,
  allow_direct_purchase BOOLEAN NOT NULL DEFAULT true,
  cover_image_url TEXT,
  certificate_included BOOLEAN NOT NULL DEFAULT true,
  approval_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (approval_status IN ('approved', 'pending_review', 'rejected', 'archived')),
  is_visible BOOLEAN NOT NULL DEFAULT false,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  submitted_by_external BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_courses_updated_at ON public.courses;
CREATE TRIGGER trg_courses_updated_at
  BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_courses_visibility_order ON public.courses (approval_status, is_visible, display_order);
CREATE INDEX IF NOT EXISTS idx_courses_instructor ON public.courses (instructor_member_id);

CREATE TABLE IF NOT EXISTS public.course_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  buyer_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp TEXT,
  city TEXT DEFAULT 'Baghdad',
  organization TEXT,
  payment_method TEXT NOT NULL DEFAULT 'zaincash' CHECK (payment_method IN ('zaincash', 'qicard', 'bank_transfer', 'cash_baghdad', 'corporate_invoice')),
  currency TEXT NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD', 'IQD')),
  amount_quoted NUMERIC(14, 2),
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (status IN ('pending_payment', 'confirmed', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_course_enrollments_updated_at ON public.course_enrollments;
CREATE TRIGGER trg_course_enrollments_updated_at
  BEFORE UPDATE ON public.course_enrollments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_course_enrollments_course ON public.course_enrollments (course_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_status ON public.course_enrollments (status);

-- ----------------------------------------------------------------------------
-- 2. DIGITAL LIBRARY (CATEGORIES & BOOKLETS/PUBLICATIONS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.library_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL DEFAULT '',
  description TEXT DEFAULT '',
  description_ar TEXT DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_library_categories_updated_at ON public.library_categories;
CREATE TRIGGER trg_library_categories_updated_at
  BEFORE UPDATE ON public.library_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_library_categories_order ON public.library_categories (is_visible, display_order);

CREATE TABLE IF NOT EXISTS public.library_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  category_id UUID REFERENCES public.library_categories(id) ON DELETE SET NULL,
  contributor_member_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  title_ar TEXT NOT NULL DEFAULT '',
  short_description TEXT DEFAULT '',
  short_description_ar TEXT DEFAULT '',
  detailed_description TEXT DEFAULT '',
  detailed_description_ar TEXT DEFAULT '',
  cover_url TEXT,
  thumbnail_url TEXT,
  file_url TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL DEFAULT 'pdf',
  mime_type TEXT NOT NULL DEFAULT 'application/pdf',
  file_size_bytes BIGINT NOT NULL DEFAULT 0 CHECK (file_size_bytes >= 0),
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  author_name TEXT NOT NULL DEFAULT '',
  author_name_ar TEXT DEFAULT '',
  publication_date DATE,
  version TEXT DEFAULT '1.0',
  access_level TEXT NOT NULL DEFAULT 'private' CHECK (access_level IN ('public', 'team_only', 'members', 'private', 'admin_only')),
  approval_status TEXT NOT NULL DEFAULT 'pending_review' CHECK (approval_status IN ('approved', 'pending_review', 'rejected', 'archived')),
  allow_download BOOLEAN NOT NULL DEFAULT true,
  allow_preview BOOLEAN NOT NULL DEFAULT true,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  views INTEGER NOT NULL DEFAULT 0,
  downloads INTEGER NOT NULL DEFAULT 0,
  content_type TEXT DEFAULT 'other',
  submitted_by_external BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_library_items_updated_at ON public.library_items;
CREATE TRIGGER trg_library_items_updated_at
  BEFORE UPDATE ON public.library_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_library_items_category ON public.library_items (category_id);
CREATE INDEX IF NOT EXISTS idx_library_items_access_approval ON public.library_items (approval_status, access_level);
CREATE INDEX IF NOT EXISTS idx_library_items_contributor ON public.library_items (contributor_member_id);

-- ----------------------------------------------------------------------------
-- 3. SYSTEMS, PRICING PACKAGES & TESTIMONIALS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.systems (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'ready_made' CHECK (kind IN ('ready_made', 'custom')),
  category TEXT NOT NULL DEFAULT 'business_systems',
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL DEFAULT '',
  short_description TEXT DEFAULT '',
  short_description_ar TEXT DEFAULT '',
  description TEXT DEFAULT '',
  description_ar TEXT DEFAULT '',
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  features_ar JSONB NOT NULL DEFAULT '[]'::jsonb,
  screenshots JSONB NOT NULL DEFAULT '[]'::jsonb,
  demo_url TEXT,
  pricing_model TEXT DEFAULT 'custom_quote',
  starting_price_usd NUMERIC(12, 2),
  starting_price_iqd NUMERIC(14, 0),
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'pilot', 'custom_only', 'in_development')),
  is_visible BOOLEAN NOT NULL DEFAULT true,
  is_featured BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_systems_updated_at ON public.systems;
CREATE TRIGGER trg_systems_updated_at
  BEFORE UPDATE ON public.systems
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_systems_visible_order ON public.systems (is_visible, display_order);

CREATE TABLE IF NOT EXISTS public.pricing_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_ar TEXT NOT NULL DEFAULT '',
  target_audience TEXT DEFAULT '',
  target_audience_ar TEXT DEFAULT '',
  description TEXT DEFAULT '',
  description_ar TEXT DEFAULT '',
  pricing_model TEXT NOT NULL DEFAULT 'fixed',
  price_usd NUMERIC(12, 2),
  price_iqd NUMERIC(14, 0),
  price_max_usd NUMERIC(12, 2),
  price_max_iqd NUMERIC(14, 0),
  promo_price_usd NUMERIC(12, 2),
  promo_price_iqd NUMERIC(14, 0),
  discount_until DATE,
  show_price BOOLEAN NOT NULL DEFAULT true,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  features_ar JSONB NOT NULL DEFAULT '[]'::jsonb,
  limits JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_highlighted BOOLEAN NOT NULL DEFAULT false,
  is_visible BOOLEAN NOT NULL DEFAULT true,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_pricing_packages_updated_at ON public.pricing_packages;
CREATE TRIGGER trg_pricing_packages_updated_at
  BEFORE UPDATE ON public.pricing_packages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_pricing_packages_visible_order ON public.pricing_packages (is_visible, display_order);

CREATE TABLE IF NOT EXISTS public.testimonials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name TEXT NOT NULL,
  client_name_ar TEXT DEFAULT '',
  company TEXT DEFAULT '',
  role_title TEXT DEFAULT '',
  role_title_ar TEXT DEFAULT '',
  quote TEXT NOT NULL,
  quote_ar TEXT DEFAULT '',
  rating SMALLINT NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  is_visible BOOLEAN NOT NULL DEFAULT false,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_testimonials_updated_at ON public.testimonials;
CREATE TRIGGER trg_testimonials_updated_at
  BEFORE UPDATE ON public.testimonials
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. ENABLE RLS & LEAST-PRIVILEGE POLICIES FOR EXISTING MODULES
-- ----------------------------------------------------------------------------
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.systems ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;

-- COURSES
DROP POLICY IF EXISTS "courses_public_approved_select" ON public.courses;
CREATE POLICY "courses_public_approved_select" ON public.courses
  FOR SELECT TO anon, authenticated
  USING ((approval_status = 'approved' AND is_visible = true) OR public.is_staff_operator());

DROP POLICY IF EXISTS "courses_public_proposal_insert" ON public.courses;
CREATE POLICY "courses_public_proposal_insert" ON public.courses
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    approval_status = 'pending_review'
    AND is_visible = false
    AND is_featured = false
    AND submitted_by_external = true
    AND instructor_member_id IS NULL
    AND display_order = 0
  );

DROP POLICY IF EXISTS "courses_staff_manage" ON public.courses;
CREATE POLICY "courses_staff_manage" ON public.courses
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- COURSE ENROLLMENTS (Public INSERT-only; zero public SELECT)
DROP POLICY IF EXISTS "course_enrollments_public_insert" ON public.course_enrollments;
CREATE POLICY "course_enrollments_public_insert" ON public.course_enrollments
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'pending_payment' AND customer_id IS NULL);

DROP POLICY IF EXISTS "course_enrollments_staff_manage" ON public.course_enrollments;
CREATE POLICY "course_enrollments_staff_manage" ON public.course_enrollments
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- LIBRARY CATEGORIES
DROP POLICY IF EXISTS "library_categories_public_select" ON public.library_categories;
CREATE POLICY "library_categories_public_select" ON public.library_categories
  FOR SELECT TO anon, authenticated
  USING (is_visible = true OR public.is_staff_operator());

DROP POLICY IF EXISTS "library_categories_staff_manage" ON public.library_categories;
CREATE POLICY "library_categories_staff_manage" ON public.library_categories
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- LIBRARY ITEMS
DROP POLICY IF EXISTS "library_items_public_select" ON public.library_items;
CREATE POLICY "library_items_public_select" ON public.library_items
  FOR SELECT TO anon
  USING (approval_status = 'approved' AND access_level = 'public');

DROP POLICY IF EXISTS "library_items_authenticated_select" ON public.library_items;
CREATE POLICY "library_items_authenticated_select" ON public.library_items
  FOR SELECT TO authenticated
  USING (
    public.is_staff_operator()
    OR (
      approval_status = 'approved'
      AND (
        access_level = 'public'
        OR (access_level IN ('team_only', 'members') AND public.is_team_member())
      )
    )
  );

DROP POLICY IF EXISTS "library_items_public_contribution_insert" ON public.library_items;
CREATE POLICY "library_items_public_contribution_insert" ON public.library_items
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    approval_status = 'pending_review'
    AND access_level = 'private'
    AND is_featured = false
    AND submitted_by_external = true
    AND views = 0
    AND downloads = 0
    AND contributor_member_id IS NULL
    AND file_url ~ '^(/api/files/private/|company-documents/|https://)'
  );

DROP POLICY IF EXISTS "library_items_staff_manage" ON public.library_items;
CREATE POLICY "library_items_staff_manage" ON public.library_items
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- SYSTEMS
DROP POLICY IF EXISTS "systems_public_select" ON public.systems;
CREATE POLICY "systems_public_select" ON public.systems
  FOR SELECT TO anon, authenticated
  USING (is_visible = true OR public.is_staff_operator());

DROP POLICY IF EXISTS "systems_staff_manage" ON public.systems;
CREATE POLICY "systems_staff_manage" ON public.systems
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- PRICING PACKAGES
DROP POLICY IF EXISTS "pricing_packages_public_select" ON public.pricing_packages;
CREATE POLICY "pricing_packages_public_select" ON public.pricing_packages
  FOR SELECT TO anon, authenticated
  USING (is_visible = true OR public.is_staff_operator());

DROP POLICY IF EXISTS "pricing_packages_staff_manage" ON public.pricing_packages;
CREATE POLICY "pricing_packages_staff_manage" ON public.pricing_packages
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

-- TESTIMONIALS
DROP POLICY IF EXISTS "testimonials_public_select" ON public.testimonials;
CREATE POLICY "testimonials_public_select" ON public.testimonials
  FOR SELECT TO anon, authenticated
  USING (is_visible = true OR public.is_staff_operator());

DROP POLICY IF EXISTS "testimonials_staff_manage" ON public.testimonials;
CREATE POLICY "testimonials_staff_manage" ON public.testimonials
  FOR ALL TO authenticated
  USING (public.is_staff_operator())
  WITH CHECK (public.is_staff_operator());

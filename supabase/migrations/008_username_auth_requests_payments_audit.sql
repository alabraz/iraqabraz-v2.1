-- ============================================================================
-- Migration 008: Username Auth Mapping, Centralized Requests, QR Payments,
-- Payment Receipts & Immutable Audit Extensions
--
-- Strictly additive & idempotent: preserves all tables, data, and RLS policies
-- established in Migrations 001 through 007. Safe to run in Supabase SQL Editor.
-- ============================================================================

-- 1. Extend profiles with unique username & explicit granular permissions
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS permissions JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS uq_profiles_username_lower
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL;

-- Prevent non-admin users from escalating permissions or hijacking username directly via RLS update
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND NOT public.is_admin_or_super()
     AND current_setting('role', true) <> 'service_role' THEN
    IF NEW.permissions IS DISTINCT FROM OLD.permissions THEN
      RAISE EXCEPTION 'Insufficient privileges to modify profile permissions' USING ERRCODE = '42501';
    END IF;
    IF NEW.username IS DISTINCT FROM OLD.username THEN
      RAISE EXCEPTION 'Insufficient privileges to modify username directly' USING ERRCODE = '42501';
    END IF;
    IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'Insufficient privileges to modify active status' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_profile_privileged_fields() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_profile_privileged_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_privileged_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_privileged_fields();

-- Helper function: check whether caller is ADMIN/SUPER_ADMIN or holds explicit profile permission
CREATE OR REPLACE FUNCTION public.has_permission(p_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    public.is_admin_or_super()
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.is_active = true
        AND p.permissions @> jsonb_build_array(p_permission)
    );
$$;

REVOKE ALL ON FUNCTION public.has_permission(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT) TO authenticated;

-- 2. Private Username -> Internal Auth Email Identity Mapping (service_role ONLY)
CREATE TABLE IF NOT EXISTS public.internal_auth_identities (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  internal_email TEXT NOT NULL,
  account_scope TEXT NOT NULL DEFAULT 'team_member' CHECK (account_scope IN ('admin', 'team_member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_internal_auth_identities_username_lower
  ON public.internal_auth_identities (lower(username));

CREATE UNIQUE INDEX IF NOT EXISTS uq_internal_auth_identities_email_lower
  ON public.internal_auth_identities (lower(internal_email));

ALTER TABLE public.internal_auth_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internal_auth_identities FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.internal_auth_identities FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.internal_auth_identities TO service_role;

-- 3. Centralized All-Requests Registry
CREATE TABLE IF NOT EXISTS public.site_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number TEXT NOT NULL UNIQUE,
  request_type TEXT NOT NULL CHECK (
    request_type IN (
      'service_request',
      'recruitment',
      'course_purchase',
      'paid_service',
      'quote_request',
      'contact_message',
      'partnership',
      'other'
    )
  ),
  requester_name TEXT NOT NULL,
  requester_email TEXT,
  requester_phone TEXT,
  contact_info JSONB NOT NULL DEFAULT '{}'::jsonb,
  title TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'new' CHECK (
    status IN (
      'new',
      'under_review',
      'in_progress',
      'awaiting_client',
      'completed',
      'rejected',
      'cancelled'
    )
  ),
  assigned_to_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  assigned_member_id UUID REFERENCES public.team_members(id) ON DELETE SET NULL,
  admin_notes TEXT NOT NULL DEFAULT '',
  is_archived BOOLEAN NOT NULL DEFAULT false,
  payment_required BOOLEAN NOT NULL DEFAULT false,
  payment_amount NUMERIC(12,2),
  payment_currency TEXT CHECK (payment_currency IN ('USD', 'IQD')),
  payment_method_code TEXT,
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (
    payment_status IN ('unpaid', 'pending_verification', 'paid', 'rejected', 'refunded')
  ),
  linked_entity_type TEXT,
  linked_entity_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_requests_type_status ON public.site_requests (request_type, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_requests_assigned_user ON public.site_requests (assigned_to_user_id);

DROP TRIGGER IF EXISTS trg_site_requests_updated_at ON public.site_requests;
CREATE TRIGGER trg_site_requests_updated_at
  BEFORE UPDATE ON public.site_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.site_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.site_requests FROM PUBLIC;
GRANT INSERT ON TABLE public.site_requests TO anon, authenticated;
GRANT SELECT, UPDATE ON TABLE public.site_requests TO authenticated;
GRANT ALL ON TABLE public.site_requests TO service_role;

-- Enforce safe defaults for public/client submission
DROP POLICY IF EXISTS "site_requests_public_insert" ON public.site_requests;
CREATE POLICY "site_requests_public_insert"
  ON public.site_requests
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    status = 'new'
    AND is_archived = false
    AND assigned_to_user_id IS NULL
    AND payment_status IN ('unpaid', 'pending_verification')
  );

DROP POLICY IF EXISTS "site_requests_staff_select" ON public.site_requests;
CREATE POLICY "site_requests_staff_select"
  ON public.site_requests
  FOR SELECT
  TO authenticated
  USING (
    public.has_app_role(ARRAY['SUPER_ADMIN', 'ADMIN', 'MANAGER']::public.app_role[])
    OR public.has_permission('manage_requests')
    OR assigned_to_user_id = auth.uid()
  );

DROP POLICY IF EXISTS "site_requests_staff_update" ON public.site_requests;
CREATE POLICY "site_requests_staff_update"
  ON public.site_requests
  FOR UPDATE
  TO authenticated
  USING (
    public.has_app_role(ARRAY['SUPER_ADMIN', 'ADMIN', 'MANAGER']::public.app_role[])
    OR public.has_permission('manage_requests')
    OR assigned_to_user_id = auth.uid()
  )
  WITH CHECK (
    public.has_app_role(ARRAY['SUPER_ADMIN', 'ADMIN', 'MANAGER']::public.app_role[])
    OR public.has_permission('manage_requests')
    OR assigned_to_user_id = auth.uid()
  );

DROP POLICY IF EXISTS "site_requests_admin_delete" ON public.site_requests;
CREATE POLICY "site_requests_admin_delete"
  ON public.site_requests
  FOR DELETE
  TO authenticated
  USING (public.is_admin_or_super());

-- 4. Immutable Per-Request History Log
CREATE TABLE IF NOT EXISTS public.site_request_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.site_requests(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_username TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_request_history_req ON public.site_request_history (request_id, created_at DESC);

ALTER TABLE public.site_request_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.site_request_history FROM PUBLIC, anon;
REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.site_request_history FROM authenticated;
GRANT SELECT, INSERT ON TABLE public.site_request_history TO authenticated;
GRANT ALL ON TABLE public.site_request_history TO service_role;

DROP POLICY IF EXISTS "site_request_history_select" ON public.site_request_history;
CREATE POLICY "site_request_history_select"
  ON public.site_request_history
  FOR SELECT
  TO authenticated
  USING (
    public.has_app_role(ARRAY['SUPER_ADMIN', 'ADMIN', 'MANAGER']::public.app_role[])
    OR public.has_permission('manage_requests')
    OR public.has_permission('view_audit_logs')
    OR EXISTS (
      SELECT 1 FROM public.site_requests sr
      WHERE sr.id = site_request_history.request_id
        AND sr.assigned_to_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "site_request_history_insert" ON public.site_request_history;
CREATE POLICY "site_request_history_insert"
  ON public.site_request_history
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_app_role(ARRAY['SUPER_ADMIN', 'ADMIN', 'MANAGER']::public.app_role[])
    OR public.has_permission('manage_requests')
    OR EXISTS (
      SELECT 1 FROM public.site_requests sr
      WHERE sr.id = site_request_history.request_id
        AND sr.assigned_to_user_id = auth.uid()
    )
  );

-- 5. QR Payment Methods Settings (ZainCash & SuperQi)
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE CHECK (code IN ('zaincash', 'superqi')),
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  qr_image_url TEXT NOT NULL DEFAULT '',
  qr_storage_path TEXT NOT NULL DEFAULT '',
  account_holder_name TEXT NOT NULL DEFAULT '',
  wallet_number TEXT NOT NULL DEFAULT '',
  instructions_ar TEXT NOT NULL DEFAULT '',
  instructions_en TEXT NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_payment_methods_updated_at ON public.payment_methods;
CREATE TRIGGER trg_payment_methods_updated_at
  BEFORE UPDATE ON public.payment_methods
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payment_methods FROM PUBLIC;
GRANT SELECT ON TABLE public.payment_methods TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.payment_methods TO authenticated;
GRANT ALL ON TABLE public.payment_methods TO service_role;

DROP POLICY IF EXISTS "payment_methods_public_enabled_select" ON public.payment_methods;
CREATE POLICY "payment_methods_public_enabled_select"
  ON public.payment_methods
  FOR SELECT
  TO anon, authenticated
  USING (
    is_enabled = true
    OR public.is_admin_or_super()
    OR public.has_permission('manage_payments')
  );

DROP POLICY IF EXISTS "payment_methods_admin_write" ON public.payment_methods;
CREATE POLICY "payment_methods_admin_write"
  ON public.payment_methods
  FOR ALL
  TO authenticated
  USING (public.is_admin_or_super() OR public.has_permission('manage_payments'))
  WITH CHECK (public.is_admin_or_super() OR public.has_permission('manage_payments'));

INSERT INTO public.payment_methods (
  code, title_ar, title_en, is_enabled, instructions_ar, instructions_en, display_order
) VALUES
  (
    'zaincash',
    'زين كاش (ZainCash)',
    'ZainCash Wallet',
    false,
    'امسح رمز QR عبر تطبيق زين كاش أو حوّل المبلغ إلى رقم المحفظة ثم ارفع صورة إشعار التحويل.',
    'Scan the QR code in ZainCash or transfer to the wallet number, then upload your transfer receipt.',
    1
  ),
  (
    'superqi',
    'سوبر كي (SuperQi)',
    'SuperQi Wallet',
    false,
    'امسح رمز QR عبر تطبيق سوبر كي أو حوّل المبلغ إلى الحساب ثم ارفع صورة إشعار التحويل.',
    'Scan the QR code in SuperQi or transfer to the account, then upload your transfer receipt.',
    2
  )
ON CONFLICT (code) DO NOTHING;

-- 6. Payment Receipts & Manual Verification Proofs
CREATE TABLE IF NOT EXISTS public.payment_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.site_requests(id) ON DELETE CASCADE,
  request_number TEXT NOT NULL,
  payment_method_code TEXT NOT NULL CHECK (payment_method_code IN ('zaincash', 'superqi')),
  amount NUMERIC(12,2),
  currency TEXT CHECK (currency IN ('USD', 'IQD')),
  receipt_url TEXT NOT NULL,
  sender_reference TEXT NOT NULL DEFAULT '',
  payment_status TEXT NOT NULL DEFAULT 'pending_verification' CHECK (
    payment_status IN ('unpaid', 'pending_verification', 'paid', 'rejected', 'refunded')
  ),
  reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  reviewer_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_receipts_request ON public.payment_receipts (request_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_payment_receipts_updated_at ON public.payment_receipts;
CREATE TRIGGER trg_payment_receipts_updated_at
  BEFORE UPDATE ON public.payment_receipts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.payment_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.payment_receipts FROM PUBLIC;
GRANT INSERT ON TABLE public.payment_receipts TO anon, authenticated;
GRANT SELECT, UPDATE ON TABLE public.payment_receipts TO authenticated;
GRANT ALL ON TABLE public.payment_receipts TO service_role;

DROP POLICY IF EXISTS "payment_receipts_public_insert" ON public.payment_receipts;
CREATE POLICY "payment_receipts_public_insert"
  ON public.payment_receipts
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    payment_status = 'pending_verification'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

DROP POLICY IF EXISTS "payment_receipts_staff_select" ON public.payment_receipts;
CREATE POLICY "payment_receipts_staff_select"
  ON public.payment_receipts
  FOR SELECT
  TO authenticated
  USING (
    public.has_app_role(ARRAY['SUPER_ADMIN', 'ADMIN', 'MANAGER']::public.app_role[])
    OR public.has_permission('manage_payments')
    OR public.has_permission('manage_requests')
  );

DROP POLICY IF EXISTS "payment_receipts_staff_update" ON public.payment_receipts;
CREATE POLICY "payment_receipts_staff_update"
  ON public.payment_receipts
  FOR UPDATE
  TO authenticated
  USING (public.is_admin_or_super() OR public.has_permission('manage_payments'))
  WITH CHECK (public.is_admin_or_super() OR public.has_permission('manage_payments'));

-- 7. Reinforce Immutable Audit Logs
ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS actor_username TEXT;

REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public.activity_logs FROM PUBLIC, anon, authenticated;

-- 8. Storage Buckets for QR Codes (Public Read) & Payment Receipts (Private)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'payment-qrs',
    'payment-qrs',
    true,
    5242880,
    ARRAY['image/png', 'image/jpeg', 'image/webp']::text[]
  ),
  (
    'payment-receipts',
    'payment-receipts',
    false,
    10485760,
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf']::text[]
  )
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "payment_qrs_public_read" ON storage.objects;
CREATE POLICY "payment_qrs_public_read"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'payment-qrs');

DROP POLICY IF EXISTS "payment_qrs_admin_write" ON storage.objects;
CREATE POLICY "payment_qrs_admin_write"
  ON storage.objects
  FOR ALL
  TO authenticated
  USING (
    bucket_id = 'payment-qrs'
    AND (public.is_admin_or_super() OR public.has_permission('manage_payments'))
  )
  WITH CHECK (
    bucket_id = 'payment-qrs'
    AND (public.is_admin_or_super() OR public.has_permission('manage_payments'))
  );

DROP POLICY IF EXISTS "payment_receipts_public_upload" ON storage.objects;
CREATE POLICY "payment_receipts_public_upload"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'payment-receipts');

DROP POLICY IF EXISTS "payment_receipts_staff_read" ON storage.objects;
CREATE POLICY "payment_receipts_staff_read"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'payment-receipts'
    AND (
      public.is_admin_or_super()
      OR public.has_permission('manage_payments')
      OR public.has_permission('manage_requests')
    )
  );

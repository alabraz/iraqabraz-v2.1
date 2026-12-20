-- ============================================================================
-- ABRAZ+ Business Management System — Migration 003: Supabase Storage Buckets
-- Buckets:
--   1. team-avatars         (PUBLIC read)
--   2. project-assets       (PUBLIC read)
--   3. team-resumes         (PRIVATE — signed URLs only)
--   4. customer-attachments (PRIVATE — signed URLs only)
--   5. company-documents    (PRIVATE — signed URLs / role-gated)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'team-avatars',
    'team-avatars',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'project-assets',
    'project-assets',
    true,
    10485760,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'team-resumes',
    'team-resumes',
    false,
    10485760,
    ARRAY[
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  ),
  (
    'customer-attachments',
    'customer-attachments',
    false,
    10485760,
    ARRAY[
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/zip'
    ]
  ),
  (
    'company-documents',
    'company-documents',
    false,
    26214400,
    ARRAY[
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain',
      'text/csv'
    ]
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ----------------------------------------------------------------------------
-- STORAGE OBJECT POLICIES (storage.objects)
-- ----------------------------------------------------------------------------

-- 1. team-avatars (Public read; staff manage OR team member updates own uid folder)
DROP POLICY IF EXISTS "team_avatars_public_read" ON storage.objects;
CREATE POLICY "team_avatars_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'team-avatars');

DROP POLICY IF EXISTS "team_avatars_authorized_write" ON storage.objects;
CREATE POLICY "team_avatars_authorized_write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'team-avatars'
    AND (
      public.is_staff_operator()
      OR (public.is_team_member() AND (storage.foldername(name))[1] = auth.uid()::text)
    )
  );

DROP POLICY IF EXISTS "team_avatars_authorized_update" ON storage.objects;
CREATE POLICY "team_avatars_authorized_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'team-avatars'
    AND (
      public.is_staff_operator()
      OR (public.is_team_member() AND (storage.foldername(name))[1] = auth.uid()::text)
    )
  )
  WITH CHECK (
    bucket_id = 'team-avatars'
    AND (
      public.is_staff_operator()
      OR (public.is_team_member() AND (storage.foldername(name))[1] = auth.uid()::text)
    )
  );

DROP POLICY IF EXISTS "team_avatars_staff_delete" ON storage.objects;
CREATE POLICY "team_avatars_staff_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'team-avatars' AND public.is_staff_operator());

-- 2. project-assets (Public read; staff only write/delete)
DROP POLICY IF EXISTS "project_assets_public_read" ON storage.objects;
CREATE POLICY "project_assets_public_read" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'project-assets');

DROP POLICY IF EXISTS "project_assets_staff_manage" ON storage.objects;
CREATE POLICY "project_assets_staff_manage" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'project-assets' AND public.is_staff_operator())
  WITH CHECK (bucket_id = 'project-assets' AND public.is_staff_operator());

-- 3. team-resumes (PRIVATE: Zero anon access; public resumes route via validated Express SUPABASE_SECRET_KEY upload)
DROP POLICY IF EXISTS "team_resumes_staff_read" ON storage.objects;
CREATE POLICY "team_resumes_staff_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'team-resumes' AND public.is_staff_operator());

DROP POLICY IF EXISTS "team_resumes_public_intake_insert" ON storage.objects;
DROP POLICY IF EXISTS "team_resumes_staff_insert" ON storage.objects;
CREATE POLICY "team_resumes_staff_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'team-resumes'
    AND public.is_staff_operator()
  );

DROP POLICY IF EXISTS "team_resumes_admin_delete" ON storage.objects;
CREATE POLICY "team_resumes_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'team-resumes' AND public.is_admin_or_super());

-- 4. customer-attachments (PRIVATE: Zero anon access; intake uploads route via validated Express SUPABASE_SECRET_KEY upload)
DROP POLICY IF EXISTS "customer_attachments_staff_read" ON storage.objects;
CREATE POLICY "customer_attachments_staff_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'customer-attachments' AND public.is_staff_operator());

DROP POLICY IF EXISTS "customer_attachments_public_intake_insert" ON storage.objects;
DROP POLICY IF EXISTS "customer_attachments_staff_insert" ON storage.objects;
CREATE POLICY "customer_attachments_staff_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'customer-attachments'
    AND public.is_staff_operator()
  );

DROP POLICY IF EXISTS "customer_attachments_admin_delete" ON storage.objects;
CREATE POLICY "customer_attachments_admin_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'customer-attachments' AND public.is_admin_or_super());

-- 5. company-documents (PRIVATE: Staff full access; TEAM_MEMBER read under team-shared/)
DROP POLICY IF EXISTS "company_documents_role_read" ON storage.objects;
CREATE POLICY "company_documents_role_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'company-documents'
    AND (
      public.is_staff_operator()
      OR (public.is_team_member() AND (storage.foldername(name))[1] = 'team-shared')
    )
  );

DROP POLICY IF EXISTS "company_documents_staff_manage" ON storage.objects;
CREATE POLICY "company_documents_staff_manage" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'company-documents' AND public.is_staff_operator())
  WITH CHECK (bucket_id = 'company-documents' AND public.is_staff_operator());

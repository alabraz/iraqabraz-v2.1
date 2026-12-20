-- ============================================================================
-- ABRAZ+ Business Management System — Verification Queries
-- Run in Supabase SQL Editor after executing Migrations 001 through 007.
-- ============================================================================

-- 1. Verify all expected tables exist and have Row Level Security (RLS) enabled
SELECT
  t.tablename AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS force_rls
FROM pg_tables t
JOIN pg_class c ON c.relname = t.tablename
JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = t.schemaname
WHERE t.schemaname = 'public'
ORDER BY t.tablename;

-- 2. Verify safe public team directory view uses security_invoker=true & security_barrier=true
SELECT
  v.table_schema,
  v.table_name,
  v.is_updatable,
  c.reloptions
FROM information_schema.views v
JOIN pg_namespace n ON n.nspname = v.table_schema
JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = v.table_name AND c.relkind = 'v'
WHERE v.table_schema = 'public'
  AND v.table_name = 'public_team_profiles';

-- 2b. Verify zero PII columns, zero anon/PUBLIC table+column grants on team_members,
--     zero non-staff write grants on public directory, and zero untrusted EXECUTE on sync trigger
SELECT
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name IN ('public_team_profiles', 'team_member_public_profiles')
     AND column_name IN ('email', 'phone', 'whatsapp', 'user_id')) AS exposed_pii_columns,
  (SELECT COUNT(*) FROM information_schema.role_table_grants
   WHERE table_schema = 'public'
     AND table_name = 'team_members'
     AND grantee IN ('anon', 'PUBLIC')) AS anon_team_members_table_grants,
  (SELECT COUNT(*) FROM information_schema.role_column_grants
   WHERE table_schema = 'public'
     AND table_name = 'team_members'
     AND grantee IN ('anon', 'PUBLIC')) AS anon_team_members_column_grants,
  (SELECT COUNT(*) FROM information_schema.role_table_grants
   WHERE table_schema = 'public'
     AND table_name IN ('team_member_public_profiles', 'public_team_profiles')
     AND grantee IN ('PUBLIC', 'anon', 'authenticated')
     AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')) AS non_staff_public_write_grants,
  (SELECT COUNT(*) FROM information_schema.routine_privileges
   WHERE routine_schema = 'public'
     AND routine_name = 'sync_team_member_public_profile'
     AND grantee IN ('PUBLIC', 'anon', 'authenticated')) AS untrusted_sync_execute_grants;

-- 3. Verify all foreign key relationships
SELECT
  tc.table_name AS child_table,
  kcu.column_name AS child_column,
  ccu.table_name AS parent_table,
  ccu.column_name AS parent_column,
  rc.delete_rule
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kcu
  ON tc.constraint_name = kcu.constraint_name
  AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage ccu
  ON ccu.constraint_name = tc.constraint_name
  AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints rc
  ON rc.constraint_name = tc.constraint_name
  AND rc.constraint_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.table_schema = 'public'
ORDER BY tc.table_name, kcu.column_name;

-- 4. Verify all indexes created across public schema
SELECT tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- 5. Verify all RLS policies on public tables
SELECT schemaname, tablename, policyname, roles, cmd, permissive
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 6. Verify SECURITY DEFINER functions (only has_app_role, handle_new_auth_user, and sync_team_member_public_profile expected)
SELECT
  n.nspname AS schema_name,
  p.proname AS function_name,
  p.prosecdef AS is_security_definer,
  p.proconfig AS config_settings
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.prosecdef = true
ORDER BY p.proname;

-- 7. Verify all 7 Storage Buckets and their public/private settings
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id IN (
  'team-avatars',
  'project-assets',
  'team-resumes',
  'customer-attachments',
  'company-documents',
  'payment-qrs',
  'payment-receipts'
)
ORDER BY id;

-- 8. Verify Storage RLS policies on storage.objects
SELECT policyname, roles, cmd, permissive
FROM pg_policies
WHERE schemaname = 'storage'
  AND tablename = 'objects'
ORDER BY policyname;

-- 9. Verify column-protection triggers & recipient CHECK constraints
SELECT event_object_table AS table_name, trigger_name, action_timing, event_manipulation
FROM information_schema.triggers
WHERE trigger_schema = 'public'
ORDER BY event_object_table, trigger_name;

SELECT conname AS constraint_name, conrelid::regclass AS table_name
FROM pg_constraint
WHERE conname IN ('chk_notifications_recipient_present')
  AND connamespace = 'public'::regnamespace;

-- 9b. Verify Migration 008 & 009 security guarantees:
--     1) internal_auth_identities has ZERO grants to PUBLIC / anon / authenticated
--     2) activity_logs & site_request_history have ZERO UPDATE/DELETE/TRUNCATE grants to PUBLIC / anon / authenticated
--     3) payment_methods contains zaincash & superqi
SELECT
  (SELECT COUNT(*) FROM information_schema.role_table_grants
   WHERE table_schema = 'public'
     AND table_name = 'internal_auth_identities'
     AND grantee IN ('PUBLIC', 'anon', 'authenticated')) AS exposed_identity_grants,
  (SELECT COUNT(*) FROM information_schema.role_table_grants
   WHERE table_schema = 'public'
     AND table_name IN ('activity_logs', 'site_request_history')
     AND grantee IN ('PUBLIC', 'anon', 'authenticated')
     AND privilege_type IN ('UPDATE', 'DELETE', 'TRUNCATE')) AS mutable_audit_grants,
  (SELECT COUNT(*) FROM public.payment_methods
   WHERE code IN ('zaincash', 'superqi')) AS seeded_payment_methods_count,
  (SELECT COUNT(*) FROM pg_tables
   WHERE schemaname = 'public'
     AND tablename IN ('consent_records', 'visitor_logs', 'push_subscriptions', 'client_notifications', 'team_works')) AS migration_009_tables_count;

-- 10. Final consolidated pass/fail readiness summary
SELECT
  (SELECT COUNT(*) FROM pg_tables WHERE schemaname = 'public') AS public_tables_count,
  (SELECT COUNT(*) FROM pg_tables t
   JOIN pg_class c ON c.relname = t.tablename
   JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = t.schemaname
   WHERE t.schemaname = 'public' AND c.relrowsecurity = false) AS rls_disabled_tables_count,
  (SELECT COUNT(*) FROM storage.buckets
   WHERE id IN ('team-avatars', 'project-assets', 'team-resumes', 'customer-attachments', 'company-documents', 'payment-qrs', 'payment-receipts')) AS storage_buckets_count,
  (SELECT COUNT(*) FROM public.company_settings WHERE setting_key = 'primary') AS company_settings_primary_count,
  (SELECT COUNT(*) FROM public.payment_methods WHERE code IN ('zaincash', 'superqi')) AS payment_methods_count,
  (SELECT COUNT(*) FROM information_schema.triggers
   WHERE trigger_schema = 'public'
     AND trigger_name IN (
       'trg_protect_team_member_columns',
       'trg_protect_customer_columns',
       'trg_protect_profile_privileged_fields',
       'trg_sync_team_member_public_profile',
       'trg_site_requests_updated_at'
     )) AS critical_security_triggers_count;

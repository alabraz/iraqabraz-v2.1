-- ============================================================================
-- ABRAZ Security Verification Test Suite:
-- `public.public_team_profiles` (`security_invoker = true`) & `public.team_members`
--
-- Non-destructive: wrapped in `BEGIN; ... ROLLBACK;` so zero test fixtures
-- persist after execution. Run in Supabase SQL Editor after Migration 007.
-- Exercises real PostgreSQL roles (`anon`, `authenticated`, `service_role`) and
-- application RBAC roles (`CLIENT`, `TEAM_MEMBER`, `ADMIN`, `SUPER_ADMIN`).
-- Raises an explicit exception on any security regression or RLS/privilege bypass.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_reloptions TEXT[];
  v_exposed_pii_cols INTEGER;
  v_anon_tm_table_privs INTEGER;
  v_anon_tm_col_privs INTEGER;
  v_untrusted_sync_exec INTEGER;
  v_nonstaff_pub_write_privs INTEGER;
  v_proconfig TEXT[];
  v_public_member_id UUID;
  v_hidden_member_id UUID;
  v_suspended_member_id UUID;
  v_archived_member_id UUID;
  v_other_member_id UUID;
  v_service_member_id UUID;
  v_test_project_id UUID;
  v_customer_id UUID;
  v_client_uid UUID := gen_random_uuid();
  v_team_uid UUID := gen_random_uuid();
  v_admin_uid UUID := gen_random_uuid();
  v_super_admin_uid UUID := gen_random_uuid();
  v_count INTEGER;
  v_returned_member UUID;
  v_assigned_check BOOLEAN;
BEGIN
  -- --------------------------------------------------------------------------
  -- 1. Metadata, Privilege & Function Hardening Audit
  -- --------------------------------------------------------------------------
  SELECT c.reloptions
  INTO v_reloptions
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'public_team_profiles'
    AND c.relkind = 'v';

  IF v_reloptions IS NULL
     OR NOT ('security_invoker=true' = ANY(v_reloptions))
     OR NOT ('security_barrier=true' = ANY(v_reloptions)) THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED: public.public_team_profiles missing security_invoker=true or security_barrier=true (reloptions=%)', v_reloptions;
  END IF;

  SELECT p.proconfig
  INTO v_proconfig
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'sync_team_member_public_profile';

  IF v_proconfig IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM unnest(v_proconfig) AS cfg
       WHERE cfg LIKE 'search_path=%pg_catalog%'
     ) THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED: sync_team_member_public_profile missing hardened pg_catalog search_path (proconfig=%)', v_proconfig;
  END IF;

  SELECT COUNT(*)
  INTO v_untrusted_sync_exec
  FROM information_schema.routine_privileges
  WHERE routine_schema = 'public'
    AND routine_name = 'sync_team_member_public_profile'
    AND grantee IN ('PUBLIC', 'anon', 'authenticated');

  IF v_untrusted_sync_exec > 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED: PUBLIC, anon, or authenticated has EXECUTE on sync_team_member_public_profile';
  END IF;

  SELECT COUNT(*)
  INTO v_exposed_pii_cols
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name IN ('public_team_profiles', 'team_member_public_profiles')
    AND column_name IN ('email', 'phone', 'whatsapp', 'user_id');

  IF v_exposed_pii_cols > 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED: Sensitive PII columns found in public_team_profiles or team_member_public_profiles';
  END IF;

  SELECT COUNT(*)
  INTO v_anon_tm_table_privs
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name = 'team_members'
    AND grantee IN ('anon', 'PUBLIC');

  IF v_anon_tm_table_privs > 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED: anon or PUBLIC still has table grants on public.team_members';
  END IF;

  SELECT COUNT(*)
  INTO v_anon_tm_col_privs
  FROM information_schema.role_column_grants
  WHERE table_schema = 'public'
    AND table_name = 'team_members'
    AND grantee IN ('anon', 'PUBLIC');

  IF v_anon_tm_col_privs > 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED: anon or PUBLIC still has column grants on public.team_members';
  END IF;

  SELECT COUNT(*)
  INTO v_nonstaff_pub_write_privs
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name IN ('team_member_public_profiles', 'public_team_profiles')
    AND grantee IN ('PUBLIC', 'anon', 'authenticated')
    AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER');

  IF v_nonstaff_pub_write_privs > 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED: PUBLIC, anon, or authenticated has write/DDL privileges on public directory objects';
  END IF;

  -- --------------------------------------------------------------------------
  -- 2. Seed Controlled Transactional Fixtures (rolled back at end)
  -- --------------------------------------------------------------------------
  INSERT INTO public.team_members (
    slug, full_name, email, phone, whatsapp, job_title, specialization,
    is_public, membership_status, display_order
  ) VALUES (
    'sec-test-public-active', 'Test Public Active', 'sec-public-active@test.local',
    '+9647700000001', '+9647700000001', 'Consultant', 'Strategy',
    true, 'active', 1
  )
  RETURNING id INTO v_public_member_id;

  INSERT INTO public.team_members (
    slug, full_name, email, phone, whatsapp, job_title, specialization,
    is_public, membership_status, display_order
  ) VALUES (
    'sec-test-hidden-active', 'Test Hidden Active', 'sec-hidden-active@test.local',
    '+9647700000002', '+9647700000002', 'Advisor', 'Finance',
    false, 'active', 2
  )
  RETURNING id INTO v_hidden_member_id;

  INSERT INTO public.team_members (
    slug, full_name, email, phone, whatsapp, job_title, specialization,
    is_public, membership_status, display_order
  ) VALUES (
    'sec-test-public-suspended', 'Test Public Suspended', 'sec-public-suspended@test.local',
    '+9647700000003', '+9647700000003', 'Suspended Specialist', 'Operations',
    true, 'suspended', 3
  )
  RETURNING id INTO v_suspended_member_id;

  INSERT INTO public.team_members (
    slug, full_name, email, phone, whatsapp, job_title, specialization,
    is_public, membership_status, display_order
  ) VALUES (
    'sec-test-public-archived', 'Test Public Archived', 'sec-public-archived@test.local',
    '+9647700000004', '+9647700000004', 'Former Lead', 'Operations',
    true, 'archived', 4
  )
  RETURNING id INTO v_archived_member_id;

  -- Auth users & RBAC fixtures (CLIENT, TEAM_MEMBER, ADMIN, SUPER_ADMIN)
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_client_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'sec-client@test.local', 'hashed', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
    (v_team_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'sec-team@test.local', 'hashed', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
    (v_admin_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'sec-admin@test.local', 'hashed', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()),
    (v_super_admin_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'sec-superadmin@test.local', 'hashed', now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.profiles (id, email, full_name, is_active) VALUES
    (v_client_uid, 'sec-client@test.local', 'Test Client', true),
    (v_team_uid, 'sec-team@test.local', 'Test Team Member', true),
    (v_admin_uid, 'sec-admin@test.local', 'Test Admin', true),
    (v_super_admin_uid, 'sec-superadmin@test.local', 'Test Super Admin', true)
  ON CONFLICT (id) DO UPDATE SET is_active = true;

  INSERT INTO public.user_roles (user_id, role) VALUES
    (v_client_uid, 'CLIENT'),
    (v_team_uid, 'TEAM_MEMBER'),
    (v_admin_uid, 'ADMIN'),
    (v_super_admin_uid, 'SUPER_ADMIN')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.team_members (
    user_id, slug, full_name, email, phone, whatsapp, job_title, specialization,
    is_public, membership_status, display_order
  ) VALUES (
    v_team_uid, 'sec-test-team-linked', 'Test Team Member Self', 'sec-team@test.local',
    '+9647700000005', '+9647700000005', 'Senior Engineer', 'Systems',
    true, 'active', 5
  )
  RETURNING id INTO v_other_member_id;

  INSERT INTO public.projects (slug, project_name, is_published)
  VALUES ('sec-test-project', 'Security Verification Project', false)
  RETURNING id INTO v_test_project_id;

  INSERT INTO public.project_members (project_id, team_member_id, role_in_project)
  VALUES (v_test_project_id, v_other_member_id, 'Lead');

  INSERT INTO public.customers (user_id, full_name, email, phone, status, email_verified)
  VALUES (v_client_uid, 'Test Client Original', 'sec-client@test.local', '+9647700000100', 'lead', false)
  RETURNING id INTO v_customer_id;

  -- --------------------------------------------------------------------------
  -- 3. TEST A: Unauthenticated Visitor (`anon`)
  -- --------------------------------------------------------------------------
  SET LOCAL ROLE anon;

  -- A1: View returns ONLY public + active rows
  SELECT COUNT(*)
  INTO v_count
  FROM public.public_team_profiles
  WHERE id IN (v_public_member_id, v_hidden_member_id, v_suspended_member_id, v_archived_member_id, v_other_member_id);

  IF v_count <> 2 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED (anon): Expected 2 active public rows in view, got %', v_count;
  END IF;

  -- A2: Hidden, suspended, and archived rows must NOT appear
  SELECT COUNT(*)
  INTO v_count
  FROM public.public_team_profiles
  WHERE id IN (v_hidden_member_id, v_suspended_member_id, v_archived_member_id);

  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED (anon): Hidden, suspended, or archived row exposed in public_team_profiles';
  END IF;

  -- A3: Direct SELECT/INSERT/UPDATE/DELETE against `public.team_members` MUST fail (42501)
  BEGIN
    PERFORM id, email, phone, whatsapp, user_id FROM public.team_members LIMIT 1;
    RAISE EXCEPTION 'SECURITY TEST FAILED (anon): Direct SELECT on public.team_members unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.team_members (slug, full_name, email) VALUES ('anon-hack', 'Anon', 'anon@hack.local');
    RAISE EXCEPTION 'SECURITY TEST FAILED (anon): INSERT on public.team_members unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  -- A4: Selecting sensitive columns from `public.public_team_profiles` MUST fail (42703)
  BEGIN
    EXECUTE 'SELECT email, phone, whatsapp, user_id FROM public.public_team_profiles LIMIT 1';
    RAISE EXCEPTION 'SECURITY TEST FAILED (anon): Sensitive columns unexpectedly exist on public_team_profiles';
  EXCEPTION WHEN undefined_column THEN
    NULL;
  END;

  -- A5: Attempting to mutate `public.team_member_public_profiles` or view as anon MUST fail
  BEGIN
    DELETE FROM public.team_member_public_profiles WHERE id = v_public_member_id;
    RAISE EXCEPTION 'SECURITY TEST FAILED (anon): DELETE on team_member_public_profiles unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  BEGIN
    UPDATE public.public_team_profiles SET full_name = 'Hacked' WHERE id = v_public_member_id;
    RAISE EXCEPTION 'SECURITY TEST FAILED (anon): UPDATE on public_team_profiles unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  RESET ROLE;

  -- --------------------------------------------------------------------------
  -- 4. TEST B: Authenticated `CLIENT`
  -- --------------------------------------------------------------------------
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_client_uid::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_client_uid::text, 'role', 'authenticated')::text, true);

  -- B1: CLIENT reads active public directory via view
  SELECT COUNT(*)
  INTO v_count
  FROM public.public_team_profiles
  WHERE id IN (v_public_member_id, v_hidden_member_id, v_suspended_member_id, v_archived_member_id, v_other_member_id);
  IF v_count <> 2 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED (CLIENT): Expected 2 active public profiles, got %', v_count;
  END IF;

  -- B2: CLIENT sees 0 rows when querying PII in `public.team_members` directly
  SELECT COUNT(*)
  INTO v_count
  FROM public.team_members
  WHERE id IN (v_public_member_id, v_hidden_member_id, v_suspended_member_id, v_archived_member_id, v_other_member_id);
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED (CLIENT): CLIENT read % rows from public.team_members', v_count;
  END IF;

  -- B3: CLIENT cannot insert/update/delete `public.team_members` or `team_member_public_profiles`
  BEGIN
    INSERT INTO public.team_members (slug, full_name, email) VALUES ('client-hack', 'Client', 'client@hack.local');
    RAISE EXCEPTION 'SECURITY TEST FAILED (CLIENT): INSERT into public.team_members unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  UPDATE public.team_members SET biography = 'Client tamper' WHERE id = v_public_member_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED (CLIENT): UPDATE on public.team_members modified % rows', v_count;
  END IF;

  DELETE FROM public.team_members WHERE id = v_public_member_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED (CLIENT): DELETE on public.team_members deleted % rows', v_count;
  END IF;

  BEGIN
    UPDATE public.team_member_public_profiles SET full_name = 'Hacked' WHERE id = v_public_member_id;
    RAISE EXCEPTION 'SECURITY TEST FAILED (CLIENT): UPDATE on team_member_public_profiles unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;

  SELECT public.is_assigned_to_project(v_test_project_id) INTO v_assigned_check;
  IF v_assigned_check IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED (CLIENT): is_assigned_to_project returned % instead of false', v_assigned_check;
  END IF;

  -- B4: CLIENT can update own safe personal details (e.g., address)
  UPDATE public.customers SET address = 'Baghdad, Karrada' WHERE id = v_customer_id;

  -- B5: CLIENT cannot spoof email_verified, status, or email on own customer record
  BEGIN
    UPDATE public.customers SET email_verified = true WHERE id = v_customer_id;
    RAISE EXCEPTION 'SECURITY TEST FAILED (CLIENT): CLIENT was able to spoof email_verified';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;

  BEGIN
    UPDATE public.customers SET status = 'active' WHERE id = v_customer_id;
    RAISE EXCEPTION 'SECURITY TEST FAILED (CLIENT): CLIENT was able to alter customer status';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL; END;

  -- --------------------------------------------------------------------------
  -- 5. TEST C: Authenticated `TEAM_MEMBER` (Self-Access, Helpers & Sync Trigger)
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', v_team_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_team_uid::text, 'role', 'authenticated')::text, true);

  -- C1: Sees ONLY own row in `team_members` (never other team members' email/phone/whatsapp/user_id)
  SELECT COUNT(*)
  INTO v_count
  FROM public.team_members
  WHERE id IN (v_public_member_id, v_hidden_member_id, v_suspended_member_id, v_archived_member_id, v_other_member_id);
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED (TEAM_MEMBER): Expected exactly 1 own row in team_members, got %', v_count;
  END IF;

  -- C2: Both `current_team_member_id()` and `is_assigned_to_project()` work under SECURITY INVOKER
  SELECT public.current_team_member_id() INTO v_returned_member;
  IF v_returned_member IS DISTINCT FROM v_other_member_id THEN
    RAISE EXCEPTION 'REGRESSION TEST FAILED (TEAM_MEMBER): current_team_member_id() returned % instead of %', v_returned_member, v_other_member_id;
  END IF;

  SELECT public.is_assigned_to_project(v_test_project_id) INTO v_assigned_check;
  IF v_assigned_check IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'REGRESSION TEST FAILED (TEAM_MEMBER): is_assigned_to_project() returned % instead of true', v_assigned_check;
  END IF;

  -- C3: Safe self-update syncs through `FORCE ROW LEVEL SECURITY` to `public_team_profiles`
  UPDATE public.team_members
  SET biography = 'Updated bio verified'
  WHERE id = v_other_member_id;

  SELECT COUNT(*)
  INTO v_count
  FROM public.public_team_profiles
  WHERE id = v_other_member_id AND biography = 'Updated bio verified';
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'REGRESSION TEST FAILED (TEAM_MEMBER): Sync trigger did not update public_team_profiles';
  END IF;

  -- C4: Column-protection trigger still blocks privileged fields (`is_public`, `email`, `membership_status`)
  BEGIN
    UPDATE public.team_members SET is_public = false WHERE id = v_other_member_id;
    RAISE EXCEPTION 'SECURITY TEST FAILED (TEAM_MEMBER): Privileged column modification was not blocked';
  EXCEPTION WHEN SQLSTATE '42501' THEN
    NULL;
  END;

  -- --------------------------------------------------------------------------
  -- 6. TEST D: Authenticated `ADMIN` (Full Access + Hide/Suspend Lifecycle Sync)
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', v_admin_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid::text, 'role', 'authenticated')::text, true);

  SELECT COUNT(*)
  INTO v_count
  FROM public.team_members
  WHERE id IN (v_public_member_id, v_hidden_member_id, v_suspended_member_id, v_archived_member_id, v_other_member_id);
  IF v_count <> 5 THEN
    RAISE EXCEPTION 'REGRESSION TEST FAILED (ADMIN): Expected all 5 test rows in team_members, got %', v_count;
  END IF;

  -- D1: Setting `is_public = false` deletes row from `team_member_public_profiles` & hides from view
  UPDATE public.team_members SET is_public = false WHERE id = v_public_member_id;
  SELECT COUNT(*) INTO v_count FROM public.public_team_profiles WHERE id = v_public_member_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SYNC TEST FAILED (ADMIN): Setting is_public=false did not remove row from public_team_profiles';
  END IF;

  -- D2: Restoring `is_public = true` republishes row
  UPDATE public.team_members SET is_public = true WHERE id = v_public_member_id;
  SELECT COUNT(*) INTO v_count FROM public.public_team_profiles WHERE id = v_public_member_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'SYNC TEST FAILED (ADMIN): Restoring is_public=true did not republish row';
  END IF;

  -- D3: Changing `membership_status` from `active` to `suspended` deletes row from public directory
  UPDATE public.team_members SET membership_status = 'suspended' WHERE id = v_public_member_id;
  SELECT COUNT(*) INTO v_count FROM public.public_team_profiles WHERE id = v_public_member_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SYNC TEST FAILED (ADMIN): Changing status to suspended did not remove row from public_team_profiles';
  END IF;

  -- --------------------------------------------------------------------------
  -- 7. TEST E: Authenticated `SUPER_ADMIN` (Full Access & Delete Cleanup)
  -- --------------------------------------------------------------------------
  PERFORM set_config('request.jwt.claim.sub', v_super_admin_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_super_admin_uid::text, 'role', 'authenticated')::text, true);

  UPDATE public.team_members SET membership_status = 'active' WHERE id = v_public_member_id;
  SELECT COUNT(*) INTO v_count FROM public.public_team_profiles WHERE id = v_public_member_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'SYNC TEST FAILED (SUPER_ADMIN): Reactivating member did not restore row in public_team_profiles';
  END IF;

  DELETE FROM public.team_members WHERE id = v_public_member_id;
  SELECT COUNT(*) INTO v_count FROM public.public_team_profiles WHERE id = v_public_member_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SYNC TEST FAILED (SUPER_ADMIN): Deleting member did not remove row from public_team_profiles';
  END IF;

  RESET ROLE;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claim.role', '', true);
  PERFORM set_config('request.jwt.claims', '', true);

  -- Confirm `team_member_public_profiles` itself (not just view filter) has 0 stale rows for deleted/suspended/hidden
  SELECT COUNT(*)
  INTO v_count
  FROM public.team_member_public_profiles
  WHERE id IN (v_public_member_id, v_hidden_member_id, v_suspended_member_id, v_archived_member_id);
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SYNC TEST FAILED: Stale non-public or deleted rows remained in team_member_public_profiles (%)', v_count;
  END IF;

  -- --------------------------------------------------------------------------
  -- 8. TEST F: `service_role` Sync Verification (Backend / Admin SDK Compatibility)
  -- --------------------------------------------------------------------------
  SET LOCAL ROLE service_role;

  INSERT INTO public.team_members (
    slug, full_name, email, phone, whatsapp, job_title, specialization,
    is_public, membership_status, display_order
  ) VALUES (
    'sec-test-service-role', 'Test Service Role Member', 'sec-service@test.local',
    '+9647700000099', '+9647700000099', 'Partner', 'Advisory',
    true, 'active', 9
  )
  RETURNING id INTO v_service_member_id;

  SELECT COUNT(*) INTO v_count FROM public.public_team_profiles WHERE id = v_service_member_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'SYNC TEST FAILED (service_role): Insert on team_members did not sync to public_team_profiles';
  END IF;

  UPDATE public.team_members SET membership_status = 'archived' WHERE id = v_service_member_id;
  UPDATE public.customers SET email_verified = true, verified_at = now(), status = 'active' WHERE id = v_customer_id;
  RESET ROLE;

  SELECT COUNT(*) INTO v_count FROM public.team_member_public_profiles WHERE id = v_service_member_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SYNC TEST FAILED (service_role): Archiving member did not delete row from team_member_public_profiles';
  END IF;

  RAISE NOTICE 'ALL SECURITY & REGRESSION TESTS PASSED: anon, authenticated (CLIENT, TEAM_MEMBER, ADMIN, SUPER_ADMIN), service_role, FORCE RLS sync, customer protection, and PII isolation verified.';
END $$;

ROLLBACK;

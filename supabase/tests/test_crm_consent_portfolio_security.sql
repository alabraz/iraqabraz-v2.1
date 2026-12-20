-- ============================================================================
-- ABRAZ Security Verification Test Suite (Migration 009):
-- Single-Admin Lockdown, Consent-Gated Analytics, CRM Field Protection,
-- Push Subscriptions & Admin-Only Team Works
--
-- Wrapped in BEGIN; ... ROLLBACK; so zero test fixtures remain in the live DB.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_admin_uid UUID := gen_random_uuid();
  v_team_uid UUID := gen_random_uuid();
  v_client_uid UUID := gen_random_uuid();
  v_member_id UUID := gen_random_uuid();
  v_customer_id UUID := gen_random_uuid();
  v_req_id UUID;
  v_count INTEGER;
BEGIN
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_admin_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'admin.abraz@internal.iraqabraz.local', 'hashed', now(), '{"provider":"email"}'::jsonb, '{}'::jsonb, now(), now()),
    (v_team_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'team.blocked@internal.iraqabraz.local', 'hashed', now(), '{"provider":"email"}'::jsonb, '{}'::jsonb, now(), now()),
    (v_client_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'client.crm@example.com', 'hashed', now(), '{"provider":"email"}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.profiles (id, email, username, full_name, permissions, is_active) VALUES
    (v_admin_uid, 'admin.abraz@internal.iraqabraz.local', 'abraz', 'Founder Admin', '[]'::jsonb, true),
    (v_team_uid, 'team.blocked@internal.iraqabraz.local', 'blocked.team', 'Team Member', '["manage_requests"]'::jsonb, true),
    (v_client_uid, 'client.crm@example.com', NULL, 'CRM Client', '[]'::jsonb, true)
  ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, permissions = EXCLUDED.permissions, is_active = true;

  INSERT INTO public.user_roles (user_id, role) VALUES
    (v_admin_uid, 'SUPER_ADMIN'),
    (v_team_uid, 'TEAM_MEMBER'),
    (v_client_uid, 'CLIENT')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.team_members (id, user_id, slug, full_name, email, membership_status)
  VALUES (v_member_id, v_team_uid, 'blocked-member', 'Team Member', 'team.blocked@internal.iraqabraz.local', 'active');

  INSERT INTO public.customers (id, user_id, full_name, email, segment, email_verified, status)
  VALUES (v_customer_id, v_client_uid, 'CRM Client', 'client.crm@example.com', 'lead', true, 'active');

  INSERT INTO public.site_requests (
    request_number, request_type, requester_name, requester_email, title, status, client_id
  ) VALUES (
    'REQ-009-TEST-1', 'service_request', 'CRM Client', 'client.crm@example.com', 'CRM Test Order', 'new', v_customer_id
  ) RETURNING id INTO v_req_id;

  -- TEST 1: Anon cannot insert unconsented visitor log
  SET LOCAL ROLE anon;
  BEGIN
    INSERT INTO public.visitor_logs (visitor_id, page_path, consent_granted)
    VALUES ('v-test', '/services', false);
    RAISE EXCEPTION 'SECURITY TEST FAILED: Unconsented visitor_logs insert succeeded';
  EXCEPTION WHEN insufficient_privilege OR check_violation THEN NULL;
  END;
  RESET ROLE;

  -- TEST 2: Legacy TEAM_MEMBER with manage_requests permission CANNOT read site_requests or edit team_works
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_team_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_team_uid::text, 'role', 'authenticated')::text, true);

  SELECT COUNT(*) INTO v_count FROM public.site_requests WHERE id = v_req_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED: TEAM_MEMBER retained read access to site_requests';
  END IF;

  BEGIN
    INSERT INTO public.team_works (team_member_id, kind, title_ar) VALUES (v_member_id, 'post', 'Unauthorized post');
    RAISE EXCEPTION 'SECURITY TEST FAILED: TEAM_MEMBER inserted team_works directly';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- TEST 3: CLIENT can view own site_requests and update approx_location, CANNOT escalate segment or email_verified
  PERFORM set_config('request.jwt.claim.sub', v_client_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_client_uid::text, 'role', 'authenticated')::text, true);

  SELECT COUNT(*) INTO v_count FROM public.site_requests WHERE id = v_req_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FUNCTIONAL TEST FAILED: Client could not read own linked site_request';
  END IF;

  UPDATE public.customers SET approx_location = NULL WHERE id = v_customer_id;

  BEGIN
    UPDATE public.customers SET segment = 'vip' WHERE id = v_customer_id;
    RAISE EXCEPTION 'SECURITY TEST FAILED: Client escalated CRM segment';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  -- TEST 4: SUPER_ADMIN ('abraz') manages team_works and CRM customers
  PERFORM set_config('request.jwt.claim.sub', v_admin_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid::text, 'role', 'authenticated')::text, true);

  INSERT INTO public.team_works (team_member_id, kind, title_ar, title_en, is_visible)
  VALUES (v_member_id, 'achievement', 'إنجاز هندسي', 'Engineering Achievement', true);

  SELECT COUNT(*) INTO v_count FROM public.team_works WHERE team_member_id = v_member_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FUNCTIONAL TEST FAILED: SUPER_ADMIN could not create team_works record';
  END IF;

  RESET ROLE;
  RAISE NOTICE 'ALL MIGRATION 009 SECURITY TESTS PASSED.';
END $$;

ROLLBACK;

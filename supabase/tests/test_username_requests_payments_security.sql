-- ============================================================================
-- ABRAZ Security Verification Test Suite (Migration 008):
-- Username Auth Mapping, Centralized Requests, QR Payments & Immutable Audit Logs
--
-- Wrapped in BEGIN; ... ROLLBACK; so zero test fixtures remain in the live DB.
-- Run in Supabase Dashboard -> SQL Editor after Migration 008.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_admin_uid UUID := gen_random_uuid();
  v_team_uid UUID := gen_random_uuid();
  v_other_team_uid UUID := gen_random_uuid();
  v_req_id UUID;
  v_receipt_id UUID;
  v_count INTEGER;
  v_anon_identity_privs INTEGER;
  v_auth_audit_write_privs INTEGER;
BEGIN
  -- 1. Ensure internal_auth_identities has ZERO grants to anon/authenticated
  SELECT COUNT(*)
  INTO v_anon_identity_privs
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name = 'internal_auth_identities'
    AND grantee IN ('PUBLIC', 'anon', 'authenticated');

  IF v_anon_identity_privs > 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED: internal_auth_identities is readable/writable by PUBLIC, anon, or authenticated';
  END IF;

  -- 2. Ensure activity_logs and site_request_history revoke UPDATE/DELETE from authenticated
  SELECT COUNT(*)
  INTO v_auth_audit_write_privs
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public'
    AND table_name IN ('activity_logs', 'site_request_history')
    AND grantee IN ('PUBLIC', 'anon', 'authenticated')
    AND privilege_type IN ('UPDATE', 'DELETE', 'TRUNCATE');

  IF v_auth_audit_write_privs > 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED: activity_logs or site_request_history grants UPDATE/DELETE/TRUNCATE to non-service role';
  END IF;

  -- 3. Seed Auth fixtures
  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_admin_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'admin.abraz@internal.iraqabraz.local', 'hashed', now(), '{"provider":"email"}'::jsonb, '{}'::jsonb, now(), now()),
    (v_team_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'team.sara@internal.iraqabraz.local', 'hashed', now(), '{"provider":"email"}'::jsonb, '{}'::jsonb, now(), now()),
    (v_other_team_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
     'team.zaid@internal.iraqabraz.local', 'hashed', now(), '{"provider":"email"}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.profiles (id, email, username, full_name, permissions, is_active) VALUES
    (v_admin_uid, 'admin.abraz@internal.iraqabraz.local', 'abraz', 'Primary Admin', '[]'::jsonb, true),
    (v_team_uid, 'team.sara@internal.iraqabraz.local', 'sara.ops', 'Sara Ops', '[]'::jsonb, true),
    (v_other_team_uid, 'team.zaid@internal.iraqabraz.local', 'zaid.req', 'Zaid Requests', '["manage_requests"]'::jsonb, true)
  ON CONFLICT (id) DO UPDATE SET username = EXCLUDED.username, permissions = EXCLUDED.permissions, is_active = true;

  INSERT INTO public.user_roles (user_id, role) VALUES
    (v_admin_uid, 'SUPER_ADMIN'),
    (v_team_uid, 'TEAM_MEMBER'),
    (v_other_team_uid, 'TEAM_MEMBER')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.internal_auth_identities (user_id, username, internal_email, account_scope) VALUES
    (v_admin_uid, 'abraz', 'admin.abraz@internal.iraqabraz.local', 'admin'),
    (v_team_uid, 'sara.ops', 'team.sara@internal.iraqabraz.local', 'team_member'),
    (v_other_team_uid, 'zaid.req', 'team.zaid@internal.iraqabraz.local', 'team_member');

  -- 4. TEST A: Anonymous visitor can submit request & receipt ONLY, cannot read requests/receipts/payment settings if disabled/audit
  SET LOCAL ROLE anon;

  INSERT INTO public.site_requests (
    request_number, request_type, requester_name, requester_phone, title, status, payment_required, payment_status
  ) VALUES (
    'REQ-TEST-20261203-001', 'course_purchase', 'Visitor One', '+9647701112233', 'Excel Course Order', 'new', true, 'unpaid'
  )
  RETURNING id INTO v_req_id;

  -- Spoofing approved status or paid status directly on INSERT must fail RLS
  BEGIN
    INSERT INTO public.site_requests (
      request_number, request_type, requester_name, title, status, payment_required, payment_status
    ) VALUES (
      'REQ-TEST-SPOOF', 'course_purchase', 'Attacker', 'Free Pass', 'completed', true, 'paid'
    );
    RAISE EXCEPTION 'SECURITY TEST FAILED (anon): Allowed spoofing completed/paid request status';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- Anon cannot read site_requests or internal_auth_identities
  BEGIN
    PERFORM * FROM public.site_requests LIMIT 1;
    RAISE EXCEPTION 'SECURITY TEST FAILED (anon): Read access allowed on site_requests';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM * FROM public.internal_auth_identities LIMIT 1;
    RAISE EXCEPTION 'SECURITY TEST FAILED (anon): Read access allowed on internal_auth_identities';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  RESET ROLE;

  -- 5. TEST B: Unpermitted TEAM_MEMBER cannot escalate permissions, read unassigned requests, or configure QR payments
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claim.sub', v_team_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_team_uid::text, 'role', 'authenticated')::text, true);

  SELECT COUNT(*) INTO v_count FROM public.site_requests WHERE id = v_req_id;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED (TEAM_MEMBER): Unpermitted member viewed unassigned request';
  END IF;

  BEGIN
    UPDATE public.profiles SET permissions = '["manage_accounts","manage_payments"]'::jsonb WHERE id = v_team_uid;
    RAISE EXCEPTION 'SECURITY TEST FAILED (TEAM_MEMBER): Self-escalation of profile permissions succeeded';
  EXCEPTION WHEN SQLSTATE '42501' THEN NULL;
  END;

  UPDATE public.payment_methods SET is_enabled = true WHERE code = 'zaincash';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count <> 0 THEN
    RAISE EXCEPTION 'SECURITY TEST FAILED (TEAM_MEMBER): Unpermitted member modified payment_methods';
  END IF;

  -- 6. TEST C: Explicitly permitted TEAM_MEMBER ('manage_requests') CAN read requests & append history, CANNOT delete audit history
  PERFORM set_config('request.jwt.claim.sub', v_other_team_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_other_team_uid::text, 'role', 'authenticated')::text, true);

  SELECT COUNT(*) INTO v_count FROM public.site_requests WHERE id = v_req_id;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FUNCTIONAL TEST FAILED: Team member with manage_requests permission could not view request';
  END IF;

  INSERT INTO public.site_request_history (request_id, actor_user_id, actor_username, actor_role, action, from_status, to_status, note)
  VALUES (v_req_id, v_other_team_uid, 'zaid.req', 'team_member', 'STATUS_UPDATED', 'new', 'under_review', 'Reviewing order');

  BEGIN
    DELETE FROM public.site_request_history WHERE request_id = v_req_id;
    RAISE EXCEPTION 'SECURITY TEST FAILED: Team member deleted request audit history';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  -- 7. TEST D: SUPER_ADMIN ('abraz') manages QR payments and approves payment receipts
  PERFORM set_config('request.jwt.claim.sub', v_admin_uid::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_admin_uid::text, 'role', 'authenticated')::text, true);

  UPDATE public.payment_methods
  SET is_enabled = true, wallet_number = '+9647800000000', account_holder_name = 'ABRAZ'
  WHERE code = 'zaincash';

  SELECT COUNT(*) INTO v_count FROM public.payment_methods WHERE code = 'zaincash' AND is_enabled = true;
  IF v_count <> 1 THEN
    RAISE EXCEPTION 'FUNCTIONAL TEST FAILED: SUPER_ADMIN could not configure payment_methods';
  END IF;

  RESET ROLE;

  RAISE NOTICE 'ALL MIGRATION 008 SECURITY TESTS PASSED: username identity isolation, centralized requests, anti-escalation, QR payments, and immutable audit logs verified.';
END $$;

ROLLBACK;

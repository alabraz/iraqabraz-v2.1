# ABRAZ Supabase Architecture, Fresh Installation & Recovery Guide

Official domain: `https://iraqabraz.com/`  
Business email: `admin@iraqabraz.com`  

---

## 1. Directory Structure

- `supabase/migrations/001_core_schema.sql` — 15 core BMS tables, enums, foreign keys, indexes, `set_updated_at()`, and `handle_new_auth_user()` trigger.
- `supabase/migrations/002_rls_policies.sql` — Isolated RBAC (`has_app_role`), `SECURITY INVOKER` helpers, RLS policies across core tables, `protect_team_member_privileged_fields()` trigger, and append-only audit grants.
- `supabase/migrations/003_storage_buckets.sql` — 5 Storage buckets (`team-avatars`, `project-assets`, `team-resumes`, `customer-attachments`, `company-documents`) and `storage.objects` RLS policies.
- `supabase/migrations/004_existing_modules.sql` — Courses, course enrollments, library categories/items, systems, pricing packages, testimonials, and their RLS policies.
- `supabase/migrations/005_baseline_company_settings.sql` — Idempotent primary `company_settings` configuration row.
- `supabase/migrations/006_client_portal_fields.sql` — Client portal fields on `customers`, client RLS policies, and `protect_customer_privileged_fields()` trigger preventing client tampering with `email_verified` or `status`.
- `supabase/migrations/007_fix_public_team_profiles_security_invoker.sql` — Non-PII public projection table (`team_member_public_profiles`), trigger synchronization (`pg_catalog, public`), `FORCE ROW LEVEL SECURITY`, `anon` revocation on `team_members`, and `public.public_team_profiles` redefined with `security_invoker = true, security_barrier = true`.
- `supabase/migrations/008_username_auth_requests_payments_audit.sql` — Strictly additive, idempotent upgrade adding `username`/`permissions` on `profiles`, `protect_profile_privileged_fields()` trigger, `has_permission()`, server-only `internal_auth_identities`, unified `site_requests` + immutable `site_request_history`, `payment_methods` (ZainCash + SuperQi seeded disabled) + `payment_receipts`, immutable `activity_logs` (`UPDATE/DELETE/TRUNCATE` revoked), and `payment-qrs` / `payment-receipts` buckets.
- `supabase/migrations/009_crm_consent_push_portfolio_team.sql` — Strictly additive upgrade enforcing Single-Admin (`abraz`) lockdown (disabling team portal / manager overrides), extending `customers` for automated CRM + opt-in geolocation, creating `consent_records`, consent-gated `visitor_logs`, `push_subscriptions`, `client_notifications`, extended portfolio case studies (`projects`), and admin-managed `team_works`.
- `supabase/functions/username-login/index.ts` — Supabase Edge Function authenticating exclusively the primary Admin username via `SUPABASE_SERVICE_ROLE_KEY` without exposing internal synthetic emails or leaking username existence (team logins rejected).
- `supabase/functions/admin-accounts/index.ts` — Supabase Edge Function restricted to the primary `SUPER_ADMIN` to update own password/profile (team/sub-admin creation disabled).
- `supabase/tests/test_public_team_profiles_security.sql` — Non-destructive transactional (`BEGIN; ... ROLLBACK;`) security & regression suite for `001`–`007`.
- `supabase/tests/test_username_requests_payments_security.sql` — Non-destructive transactional test suite verifying `008` identity isolation, immutable audit trails, request intake, and payment settings.
- `supabase/tests/test_crm_consent_portfolio_security.sql` — Non-destructive transactional test suite verifying `009` single-admin lockdown, consent-gated visitor analytics, CRM field protection, and admin-only team works.
- `supabase/verify.sql` — Final read-only health verification queries covering all `public` tables, `security_invoker=true` view `reloptions`, zero PII leaks, zero `anon` privileges on `team_members` / `internal_auth_identities`, immutable audit grants, foreign keys, indexes, policies, triggers, and all 7 Storage buckets.
- `supabase/rollback.sql` — Guarded schema reset script for `public` tables only (aborts automatically if live operational data exists; never touches `auth.users` or Storage objects).

---

## 2. Environment Variables Setup (Hostinger / Vite Ready)

- **Frontend Vite Browser Build (ONLY 2 public variables needed on Hostinger / static Vite builds)**:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
  *(Zero secrets, zero Service Role keys, zero admin passwords in Vite env or client code.)*
- **Backend / Edge Function Secrets (Server-only — NEVER prefix with `VITE_` and NEVER commit to Git)**:
  - `SUPABASE_URL`
  - `SUPABASE_PUBLISHABLE_KEY`
  - `SUPABASE_SECRET_KEY` *(or `SUPABASE_SERVICE_ROLE_KEY` in Supabase Edge Function Secrets)*
  - `SESSION_SECRET` & optional `ADMIN_PASSCODE` *(if running Node/Express `server.ts`)*

`.gitignore` excludes `.env*` while keeping `.env.example` tracked without secrets.

---

## 3. Database Schema & Entity Summary

### Core BMS Tables (`001` + `006` + `007` + `008` + `009`)
- `profiles`, `user_roles`, `internal_auth_identities`, `customers`, `services`, `team_members`, `team_member_public_profiles`, `team_works`, `service_requests`, `service_request_status_history`, `site_requests`, `site_request_history`, `payment_methods`, `payment_receipts`, `consent_records`, `visitor_logs`, `push_subscriptions`, `client_notifications`, `team_applications`, `projects`, `project_members`, `documents`, `notifications`, `activity_logs`, `contact_messages`, `company_settings`.
- Public Read View: `public.public_team_profiles` (`security_invoker = true, security_barrier = true`).

### Preserved Site Modules (`004_existing_modules.sql`)
- `courses`, `course_enrollments`, `library_categories`, `library_items`, `systems`, `pricing_packages`, `testimonials`.

---

## 4. Installation & Upgrade Guide

### A. Upgrading an Existing Live Supabase Project (Non-Destructive)
If Migrations `001`–`007` are already installed in Supabase Dashboard:
1. Run `supabase/migrations/008_username_auth_requests_payments_audit.sql` and `supabase/migrations/009_crm_consent_push_portfolio_team.sql` in **Supabase Dashboard -> SQL Editor -> New Query**.
2. Run `supabase/tests/test_crm_consent_portfolio_security.sql` and confirm completion cleanly without exceptions.
3. Run `supabase/verify.sql` — inspect Queries `9b` (`exposed_identity_grants = 0`, `mutable_audit_grants = 0`, `seeded_payment_methods_count = 2`, `migration_009_tables_count = 5`) and `10`.
4. Deploy Edge Functions (`username-login` & `admin-accounts`) with `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in **Supabase Edge Function Secrets**.
5. Preserve your existing primary Super Admin (e.g., `muhamadalabraz@gmail.com`) and attach username `'abraz'`:
   ```sql
   UPDATE public.profiles
   SET username = 'abraz', is_active = true
   WHERE lower(email) = lower('muhamadalabraz@gmail.com');

   INSERT INTO public.internal_auth_identities (user_id, username, internal_email, account_scope)
   SELECT id, 'abraz', email, 'admin'
   FROM auth.users
   WHERE lower(email) = lower('muhamadalabraz@gmail.com')
   ON CONFLICT (user_id) DO UPDATE SET username = 'abraz', internal_email = EXCLUDED.internal_email, account_scope = 'admin';
   ```

### B. Fresh Installation From Scratch on a New Supabase Project
Execute every file **in exact order** inside **Supabase Dashboard -> SQL Editor**:
1. `supabase/migrations/001_core_schema.sql`
2. `supabase/migrations/002_rls_policies.sql`
3. `supabase/migrations/003_storage_buckets.sql`
4. `supabase/migrations/004_existing_modules.sql`
5. `supabase/migrations/005_baseline_company_settings.sql`
6. `supabase/migrations/006_client_portal_fields.sql`
7. `supabase/migrations/007_fix_public_team_profiles_security_invoker.sql`
8. `supabase/migrations/008_username_auth_requests_payments_audit.sql`
9. `supabase/migrations/009_crm_consent_push_portfolio_team.sql`
10. Run `supabase/tests/test_public_team_profiles_security.sql`, `supabase/tests/test_username_requests_payments_security.sql`, and `supabase/tests/test_crm_consent_portfolio_security.sql`.
11. Run `supabase/verify.sql` and verify **Security Advisor -> Refresh** reports zero errors.
12. Create the sole primary `SUPER_ADMIN` user (`abraz`) via **Authentication -> Users** in Supabase Dashboard (with a strong password you choose there) and link `user_roles` + `internal_auth_identities`.

---

## 5. Legacy Database Re-Initialization & Recovery Plan

Before performing any operation on an existing database, take a **full database backup**. Choose the path matching your goal:

- **Option A — Clean Install on a Brand-New Supabase Project**: Legacy project stays untouched as fallback while running Steps 1–12 on the new project.
- **Option B — Safe In-Place Upgrade (`008` + `009`) *(Zero Data Loss)***: Preserves all `auth.users`, `storage.buckets`, `storage.objects`, customers, team profiles, projects, services, courses, and library items; only adds new columns/tables/buckets/policies.
- **Option C — Controlled `public` Schema Reset (`supabase/rollback.sql`)**: Aborts automatically if live operational data exists; never touches `auth.users` or `storage.objects`.

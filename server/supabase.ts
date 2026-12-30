import 'dotenv/config';
import { createClient, type EmailOtpType, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AdminRole,
  ClientAccountPublic,
  CookieConsentPreferences,
  PaymentMethodConfig,
  PushSubscriptionRecord,
  ServiceRequestRecord,
  SiteRequestRecord,
  VisitorLogRecord,
  VisitorProfileSummary,
} from '../src/types/platform.ts';

let publicClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

function readPublicEnv() {
  const url = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim() || '';
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    '';
  return { url, publishableKey };
}

function readSecretEnv(): string {
  return (
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    ''
  );
}

export function getSupabaseConfigStatus() {
  const { url, publishableKey } = readPublicEnv();
  return {
    hasUrl: Boolean(url),
    hasPublishableKey: Boolean(publishableKey),
    hasSecretKey: Boolean(readSecretEnv()),
    url: url || null,
  };
}

/**
 * Anon / Publishable client for standard RLS-enforced server queries and auth verification.
 */
export function getSupabasePublicClient(): SupabaseClient {
  const { url, publishableKey } = readPublicEnv();
  if (!url || !publishableKey) {
    throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be configured.');
  }
  if (!publicClient) {
    publicClient = createClient(url, publishableKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return publicClient;
}

/**
 * Privileged server-only client using SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).
 * Strictly for backend Express routes after server-side RBAC checks, signed private URLs,
 * and owner-controlled setup utilities. Never import this module in frontend code.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  const { url } = readPublicEnv();
  const secretKey = readSecretEnv();
  if (!url || !secretKey) {
    throw new Error(
      'SUPABASE_SECRET_KEY is not configured in server environment. Add it via Settings -> Secrets before calling privileged Supabase admin operations.'
    );
  }
  if (!adminClient) {
    adminClient = createClient(url, secretKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return adminClient;
}

export interface SupabaseConnectivityReport {
  configured: boolean;
  hasUrl: boolean;
  hasPublishableKey: boolean;
  hasSecretKey: boolean;
  url: string | null;
  authReachable: boolean;
  restReachable: boolean;
  schemaReady: boolean;
  error?: string;
}

/**
 * Non-destructive health check verifying reachability of Supabase Auth & PostgREST endpoints.
 */
export async function checkSupabaseConnectivity(): Promise<SupabaseConnectivityReport> {
  const cfg = getSupabaseConfigStatus();
  const { url, publishableKey } = readPublicEnv();

  if (!url || !publishableKey) {
    return {
      configured: false,
      ...cfg,
      authReachable: false,
      restReachable: false,
      schemaReady: false,
      error: 'Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY',
    };
  }

  let authReachable = false;
  let restReachable = false;
  let schemaReady = false;

  try {
    const authRes = await fetch(`${url.replace(/\/$/, '')}/auth/v1/settings`, {
      headers: {
        apikey: publishableKey,
      },
    });
    authReachable = authRes.ok;

    const client = getSupabasePublicClient();
    const { error } = await client.from('company_settings').select('id').limit(1);
    if (!error) {
      restReachable = true;
      schemaReady = true;
    } else if (error.code === 'PGRST205' || error.message.includes('Could not find the table')) {
      restReachable = true;
      schemaReady = false;
    } else {
      restReachable = true;
      schemaReady = false;
      return {
        configured: true,
        ...cfg,
        authReachable,
        restReachable,
        schemaReady,
        error: `${error.code || 'REST_ERROR'}: ${error.message}`,
      };
    }

    return {
      configured: true,
      ...cfg,
      authReachable,
      restReachable,
      schemaReady,
    };
  } catch (err) {
    return {
      configured: true,
      ...cfg,
      authReachable,
      restReachable,
      schemaReady,
      error: err instanceof Error ? err.message : 'Unknown connection error',
    };
  }
}

export interface SupabaseNodeDiagnostics extends SupabaseConnectivityReport {
  tables: Record<string, number | null>;
  storageBuckets: string[];
  requiredBucketsPresent: boolean;
}

const CORE_TABLES = [
  'company_settings',
  'customers',
  'services',
  'team_members',
  'team_works',
  'projects',
  'systems',
  'courses',
  'library_items',
  'pricing_packages',
  'service_requests',
  'site_requests',
  'payment_methods',
  'consent_records',
  'visitor_logs',
  'visitor_profiles',
  'push_subscriptions',
] as const;

const EXPECTED_BUCKETS = [
  'team-avatars',
  'project-assets',
  'team-resumes',
  'customer-attachments',
  'company-documents',
  'payment-qrs',
  'payment-receipts',
  'portfolio-public',
  'portfolio-internal',
  'public-assets',
  'project-previews',
  'client-logos',
  'brand-identities',
  'internal-documents',
];

/**
 * Full Node.js server-side diagnostic report for the Super Admin Console.
 */
export async function checkSupabaseNodeDiagnostics(): Promise<SupabaseNodeDiagnostics> {
  const base = await checkSupabaseConnectivity();
  const tables: Record<string, number | null> = {};
  let storageBuckets: string[] = [];

  if (!base.hasSecretKey || !base.configured) {
    for (const tableName of CORE_TABLES) {
      tables[tableName] = null;
    }
    return {
      ...base,
      tables,
      storageBuckets,
      requiredBucketsPresent: false,
    };
  }

  try {
    const admin = getSupabaseAdminClient();
    await Promise.all(
      CORE_TABLES.map(async (tableName) => {
        const { count, error } = await admin
          .from(tableName)
          .select('*', { count: 'exact', head: true });
        tables[tableName] = error ? null : (count ?? 0);
      })
    );

    const { data: buckets } = await admin.storage.listBuckets();
    storageBuckets = (buckets || []).map((b) => b.id || b.name).filter(Boolean);
    const bucketSet = new Set(storageBuckets);
    const requiredBucketsPresent = EXPECTED_BUCKETS.every((id) => bucketSet.has(id));

    return {
      ...base,
      schemaReady: base.schemaReady || tables.company_settings !== null,
      tables,
      storageBuckets,
      requiredBucketsPresent,
    };
  } catch (err) {
    return {
      ...base,
      tables,
      storageBuckets,
      requiredBucketsPresent: false,
      error: base.error || (err instanceof Error ? err.message : 'Diagnostics failed'),
    };
  }
}

export async function registerClientWithSupabaseEmail(input: {
  email: string;
  password: string;
  redirectTo: string;
  metadata: {
    full_name: string;
    phone: string;
    gender: string;
    date_of_birth: string;
    address: string;
  };
}): Promise<{
  configured: boolean;
  verificationEmailSent: boolean;
  supabaseUserId?: string;
  emailConfirmed: boolean;
  alreadyRegistered?: boolean;
  error?: string;
}> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasPublishableKey) {
    return {
      configured: false,
      verificationEmailSent: false,
      emailConfirmed: false,
    };
  }

  try {
    const client = getSupabasePublicClient();
    const { data, error } = await client.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: input.redirectTo,
        data: {
          ...input.metadata,
          account_type: 'CLIENT',
        },
      },
    });

    if (error) {
      const lower = (error.message || '').toLowerCase();
      return {
        configured: true,
        verificationEmailSent: false,
        emailConfirmed: false,
        alreadyRegistered: lower.includes('already registered') || lower.includes('already exists'),
        error: error.message,
      };
    }

    const emailConfirmed = Boolean(data.user?.email_confirmed_at);
    // Supabase returns an empty identities array if the email already exists & obfuscation is enabled.
    const hasIdentity = !data.user?.identities || data.user.identities.length > 0;
    if (!hasIdentity) {
      return {
        configured: true,
        verificationEmailSent: false,
        supabaseUserId: data.user?.id,
        emailConfirmed: false,
        alreadyRegistered: true,
        error: 'User already registered',
      };
    }

    return {
      configured: true,
      verificationEmailSent: !emailConfirmed,
      supabaseUserId: data.user?.id,
      emailConfirmed,
    };
  } catch (err) {
    return {
      configured: true,
      verificationEmailSent: false,
      emailConfirmed: false,
      error: err instanceof Error ? err.message : 'Supabase signUp failed',
    };
  }
}

export async function resendClientSupabaseVerification(input: {
  email: string;
  redirectTo: string;
}): Promise<{
  configured: boolean;
  verificationEmailSent: boolean;
  error?: string;
}> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasPublishableKey) {
    return { configured: false, verificationEmailSent: false };
  }
  try {
    const client = getSupabasePublicClient();
    const { error } = await client.auth.resend({
      type: 'signup',
      email: input.email,
      options: {
        emailRedirectTo: input.redirectTo,
      },
    });
    if (error) {
      return { configured: true, verificationEmailSent: false, error: error.message };
    }
    return { configured: true, verificationEmailSent: true };
  } catch (err) {
    return {
      configured: true,
      verificationEmailSent: false,
      error: err instanceof Error ? err.message : 'Resend failed',
    };
  }
}

export async function signInClientWithSupabase(input: {
  email: string;
  password: string;
}): Promise<{
  configured: boolean;
  supabaseUserId?: string;
  emailConfirmed: boolean;
  needsEmailVerification?: boolean;
  error?: string;
}> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasPublishableKey) {
    return { configured: false, emailConfirmed: false };
  }
  try {
    const client = getSupabasePublicClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });
    if (error) {
      const msg = error.message || '';
      const unconfirmed = msg.toLowerCase().includes('email not confirmed');
      return {
        configured: true,
        emailConfirmed: false,
        needsEmailVerification: unconfirmed,
        error: msg,
      };
    }
    return {
      configured: true,
      supabaseUserId: data.user?.id,
      emailConfirmed: Boolean(data.user?.email_confirmed_at),
    };
  } catch (err) {
    return {
      configured: true,
      emailConfirmed: false,
      error: err instanceof Error ? err.message : 'Supabase sign-in error',
    };
  }
}

export async function verifySupabaseEmailCallback(input: {
  accessToken?: string;
  tokenHash?: string;
  type?: string;
}): Promise<{
  configured: boolean;
  verified: boolean;
  email?: string;
  supabaseUserId?: string;
  verifiedAt?: string;
  metadata?: Record<string, unknown>;
  error?: string;
}> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasPublishableKey) {
    return { configured: false, verified: false, error: 'Supabase not configured' };
  }

  try {
    const client = getSupabasePublicClient();
    if (input.accessToken) {
      const { data, error } = await client.auth.getUser(input.accessToken);
      if (error || !data.user) {
        return {
          configured: true,
          verified: false,
          error: error?.message || 'Invalid verification session token.',
        };
      }
      const isConfirmed = Boolean(data.user.email_confirmed_at || data.user.confirmed_at);
      return {
        configured: true,
        verified: isConfirmed,
        email: data.user.email || undefined,
        supabaseUserId: data.user.id,
        verifiedAt: data.user.email_confirmed_at || new Date().toISOString(),
        metadata: (data.user.user_metadata || {}) as Record<string, unknown>,
      };
    }

    if (input.tokenHash) {
      const otpType: EmailOtpType =
        input.type === 'email' || input.type === 'magiclink' || input.type === 'recovery'
          ? input.type
          : 'signup';
      const { data, error } = await client.auth.verifyOtp({
        token_hash: input.tokenHash,
        type: otpType,
      });
      if (error || !data.user) {
        return {
          configured: true,
          verified: false,
          error: error?.message || 'Verification link expired or invalid.',
        };
      }
      return {
        configured: true,
        verified: true,
        email: data.user.email || undefined,
        supabaseUserId: data.user.id,
        verifiedAt: data.user.email_confirmed_at || new Date().toISOString(),
        metadata: (data.user.user_metadata || {}) as Record<string, unknown>,
      };
    }

    return { configured: true, verified: false, error: 'Missing verification token.' };
  } catch (err) {
    return {
      configured: true,
      verified: false,
      error: err instanceof Error ? err.message : 'Verification callback failed.',
    };
  }
}

export async function hasSupabaseAdminUsers(): Promise<boolean> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return false;
  try {
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from('user_roles')
      .select('id')
      .eq('role', 'SUPER_ADMIN')
      .limit(1);
    if (error) return false;
    return Boolean(data && data.length > 0);
  } catch {
    return false;
  }
}

export async function verifySupabaseSuperAdminByUserId(userId: string): Promise<{
  valid: boolean;
  statusCode?: number;
  userId?: string;
  email?: string;
  username?: string;
  displayName?: string;
  error?: string;
}> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) {
    return { valid: false, statusCode: 503, error: 'Supabase server configuration is missing.' };
  }

  try {
    const admin = getSupabaseAdminClient();
    const [{ data: roleRow, error: roleErr }, { data: profileRow, error: profErr }, { data: authRes, error: authErr }] =
      await Promise.all([
        admin
          .from('user_roles')
          .select('role')
          .eq('user_id', userId)
          .eq('role', 'SUPER_ADMIN')
          .maybeSingle(),
        admin
          .from('profiles')
          .select('id, email, username, full_name, is_active')
          .eq('id', userId)
          .maybeSingle(),
        admin.auth.admin.getUserById(userId),
      ]);

    if (roleErr || profErr || authErr) {
      return { valid: false, statusCode: 503, error: 'Database role verification temporarily unavailable.' };
    }

    if (!authRes?.user) {
      return { valid: false, statusCode: 401, error: 'Administrator user record not found.' };
    }

    const bannedUntil = (authRes.user as { banned_until?: string | null }).banned_until;
    if (bannedUntil && new Date(bannedUntil).getTime() > Date.now()) {
      return { valid: false, statusCode: 403, error: 'Administrator account is suspended.' };
    }

    if (!roleRow || String(roleRow.role) !== 'SUPER_ADMIN') {
      return { valid: false, statusCode: 403, error: 'Only the sole SUPER_ADMIN account is authorized.' };
    }

    if (!profileRow || profileRow.is_active === false) {
      return { valid: false, statusCode: 403, error: 'Administrator profile is disabled or missing.' };
    }

    const resolvedEmail =
      (authRes.user.email || (profileRow.email ? String(profileRow.email) : '')).trim().toLowerCase();
    const resolvedUsername = profileRow.username ? String(profileRow.username).trim().toLowerCase() : 'abraz';
    const displayName =
      (profileRow.full_name && String(profileRow.full_name).trim()) || 'ABRAZ Super Administrator';

    return {
      valid: true,
      userId,
      email: resolvedEmail,
      username: resolvedUsername,
      displayName,
    };
  } catch (err) {
    return {
      valid: false,
      statusCode: 503,
      error: err instanceof Error ? err.message : 'Unable to verify SUPER_ADMIN status.',
    };
  }
}

export async function authenticateAdminWithSupabase(input: {
  email: string;
  password: string;
}): Promise<{
  authenticated: boolean;
  statusCode?: number;
  supabaseUserId?: string;
  email?: string;
  username?: string;
  role?: AdminRole;
  displayName?: string;
  error?: string;
}> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasPublishableKey || !cfg.hasSecretKey) {
    return {
      authenticated: false,
      statusCode: 503,
      error: 'Supabase authentication is not configured on the server.',
    };
  }

  try {
    const pub = getSupabasePublicClient();
    const { data, error } = await pub.auth.signInWithPassword({
      email: input.email,
      password: input.password,
    });
    if (error || !data.user) {
      return {
        authenticated: false,
        statusCode: 401,
        error: 'Invalid administrator credentials.',
      };
    }

    // Strictly verify role by Auth UUID in user_roles + profiles (never trust user_metadata)
    const verified = await verifySupabaseSuperAdminByUserId(data.user.id);
    if (!verified.valid) {
      return {
        authenticated: false,
        statusCode: verified.statusCode || 403,
        error: verified.error || 'Account does not hold SUPER_ADMIN privileges.',
      };
    }

    const admin = getSupabaseAdminClient();
    await admin
      .from('profiles')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', data.user.id);

    return {
      authenticated: true,
      supabaseUserId: data.user.id,
      email: verified.email || input.email.toLowerCase(),
      username: verified.username || 'abraz',
      role: 'super_admin',
      displayName: verified.displayName,
    };
  } catch (err) {
    return {
      authenticated: false,
      statusCode: 503,
      error: err instanceof Error ? err.message : 'Supabase admin authentication failed.',
    };
  }
}

export async function resolveAuthEmailByUsername(
  identifier: string
): Promise<{ email?: string; userId?: string; username?: string }> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return {};
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return {};

  try {
    const admin = getSupabaseAdminClient();

    // 1. Primary lookup: private server-only internal_auth_identities verified against SUPER_ADMIN role
    const { data: identity } = await admin
      .from('internal_auth_identities')
      .select('user_id, internal_email, username, account_scope')
      .ilike('username', normalized)
      .eq('account_scope', 'admin')
      .maybeSingle();

    if (identity?.user_id && identity?.internal_email) {
      const verified = await verifySupabaseSuperAdminByUserId(String(identity.user_id));
      if (verified.valid) {
        return {
          email: verified.email || String(identity.internal_email).toLowerCase(),
          userId: verified.userId,
          username: verified.username || String(identity.username).toLowerCase(),
        };
      }
    }

    // 2. Profiles username mapping verified strictly against SUPER_ADMIN role by user UUID
    const { data: profileRow } = await admin
      .from('profiles')
      .select('id, email, username, is_active')
      .ilike('username', normalized)
      .maybeSingle();

    if (profileRow?.id && profileRow.is_active !== false) {
      const verified = await verifySupabaseSuperAdminByUserId(String(profileRow.id));
      if (verified.valid && verified.email) {
        return {
          email: verified.email,
          userId: verified.userId,
          username: verified.username || normalized,
        };
      }
    }

    // 3. Single-SUPER_ADMIN fallback for canonical username `abraz` using server-only role lookup
    if (normalized === 'abraz') {
      const { data: superRows } = await admin
        .from('user_roles')
        .select('user_id')
        .eq('role', 'SUPER_ADMIN')
        .limit(2);
      if (superRows && superRows.length === 1) {
        const verified = await verifySupabaseSuperAdminByUserId(String(superRows[0].user_id));
        if (verified.valid && verified.email && (!verified.username || verified.username === 'abraz')) {
          return {
            email: verified.email,
            userId: verified.userId,
            username: verified.username || 'abraz',
          };
        }
      }
    }
  } catch {
    // Fail closed if lookup errors
  }
  return {};
}

export async function authenticateAdminByUsernameWithSupabase(input: {
  username: string;
  password: string;
}): Promise<{
  authenticated: boolean;
  statusCode?: number;
  supabaseUserId?: string;
  email?: string;
  username?: string;
  role?: AdminRole;
  displayName?: string;
  error?: string;
}> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasPublishableKey || !cfg.hasSecretKey) {
    return {
      authenticated: false,
      statusCode: 503,
      error: 'Supabase authentication is not configured on the server.',
    };
  }

  const normalized = input.username.trim().toLowerCase();
  if (!normalized || normalized.includes('@')) {
    return {
      authenticated: false,
      statusCode: 401,
      error: 'Invalid username or password.',
    };
  }

  const resolved = await resolveAuthEmailByUsername(normalized);
  if (!resolved.email) {
    return {
      authenticated: false,
      statusCode: 401,
      error: 'Invalid username or password.',
    };
  }

  const authRes = await authenticateAdminWithSupabase({
    email: resolved.email,
    password: input.password,
  });

  if (!authRes.authenticated) {
    return authRes;
  }

  return {
    ...authRes,
    email: resolved.email,
    username: authRes.username || resolved.username || normalized,
  };
}

export async function persistSupabaseAdminSession(input: {
  id: string;
  userId: string;
  username: string;
  expiresAt: string;
  ipAddress?: string;
  userAgent?: string;
}): Promise<void> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return;
  try {
    const admin = getSupabaseAdminClient();
    await admin.from('admin_sessions').insert({
      id: input.id,
      user_id: input.userId,
      username: input.username,
      expires_at: input.expiresAt,
      last_seen_at: new Date().toISOString(),
      ip_address: (input.ipAddress || '').slice(0, 100),
      user_agent: (input.userAgent || '').slice(0, 300),
    });
  } catch {
    // Non-fatal if migration 011 admin_sessions table hasn't been applied yet
  }
}

export async function checkAndTouchSupabaseAdminSession(input: {
  sessionId: string;
  userId: string;
  idleTimeoutMs: number;
}): Promise<{ checked: boolean; valid: boolean; reason?: string }> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) {
    return { checked: false, valid: true };
  }
  try {
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from('admin_sessions')
      .select('id, user_id, expires_at, last_seen_at, revoked_at')
      .eq('id', input.sessionId)
      .maybeSingle();

    if (error) {
      // Table may not exist yet before migration 011 is applied
      if (error.code === 'PGRST205' || error.code === '42P01' || error.message.includes('admin_sessions')) {
        return { checked: false, valid: true };
      }
      return { checked: true, valid: false, reason: 'Session store verification failed.' };
    }

    if (!data || String(data.user_id) !== input.userId) {
      return { checked: true, valid: false, reason: 'Session not found or invalidated.' };
    }
    if (data.revoked_at) {
      return { checked: true, valid: false, reason: 'Session has been signed out.' };
    }
    const now = Date.now();
    if (new Date(String(data.expires_at)).getTime() <= now) {
      return { checked: true, valid: false, reason: 'Session expired. Please sign in again.' };
    }
    if (now - new Date(String(data.last_seen_at)).getTime() > input.idleTimeoutMs) {
      await revokeSupabaseAdminSession(input.sessionId);
      return { checked: true, valid: false, reason: 'Session timed out due to inactivity.' };
    }

    await admin
      .from('admin_sessions')
      .update({ last_seen_at: new Date(now).toISOString() })
      .eq('id', input.sessionId);

    return { checked: true, valid: true };
  } catch {
    return { checked: false, valid: true };
  }
}

export async function revokeSupabaseAdminSession(sessionId: string): Promise<void> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return;
  try {
    const admin = getSupabaseAdminClient();
    await admin
      .from('admin_sessions')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', sessionId);
  } catch {
    // ignore if table not yet created
  }
}

export async function fetchSingleSuperAdminSummary(): Promise<Array<{
  id: string;
  username: string;
  displayName: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
}>> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return [];
  try {
    const admin = getSupabaseAdminClient();
    const { data: roleRow } = await admin
      .from('user_roles')
      .select('user_id')
      .eq('role', 'SUPER_ADMIN')
      .limit(1)
      .maybeSingle();
    if (!roleRow?.user_id) return [];

    const { data: prof } = await admin
      .from('profiles')
      .select('id, username, full_name, is_active, created_at, last_login_at')
      .eq('id', roleRow.user_id)
      .maybeSingle();
    if (!prof) return [];

    return [
      {
        id: String(prof.id),
        username: prof.username ? String(prof.username).toLowerCase() : 'abraz',
        displayName: prof.full_name ? String(prof.full_name) : 'ABRAZ Super Administrator',
        role: 'super_admin',
        isActive: prof.is_active !== false,
        createdAt: prof.created_at ? String(prof.created_at) : new Date().toISOString(),
        lastLoginAt: prof.last_login_at ? String(prof.last_login_at) : undefined,
      },
    ];
  } catch {
    return [];
  }
}

export async function updatePrimarySuperAdminInSupabase(input: {
  userId: string;
  displayName?: string;
  username?: string;
  newPassword?: string;
}): Promise<{
  ok: boolean;
  user?: {
    id: string;
    username: string;
    displayName: string;
    role: AdminRole;
    isActive: boolean;
    createdAt: string;
    lastLoginAt?: string;
  };
  error?: string;
}> {
  const verified = await verifySupabaseSuperAdminByUserId(input.userId);
  if (!verified.valid) {
    return { ok: false, error: verified.error || 'Unauthorized SUPER_ADMIN user.' };
  }

  try {
    const admin = getSupabaseAdminClient();
    const nextUsername = input.username?.trim().toLowerCase() || verified.username || 'abraz';
    const nextDisplayName = input.displayName?.trim() || verified.displayName || 'ABRAZ Super Administrator';

    if (input.newPassword) {
      const { error: pwdErr } = await admin.auth.admin.updateUserById(input.userId, {
        password: input.newPassword,
        email_confirm: true,
      });
      if (pwdErr) {
        return { ok: false, error: pwdErr.message };
      }
    }

    const { error: profErr } = await admin
      .from('profiles')
      .update({
        full_name: nextDisplayName,
        username: nextUsername,
      })
      .eq('id', input.userId);
    if (profErr) {
      return { ok: false, error: profErr.message };
    }

    if (verified.email) {
      try {
        await admin.from('internal_auth_identities').upsert(
          {
            user_id: input.userId,
            username: nextUsername,
            internal_email: verified.email,
            account_scope: 'admin',
          },
          { onConflict: 'user_id' }
        );
      } catch {
        // Ignore if table not migrated yet
      }
    }

    const list = await fetchSingleSuperAdminSummary();
    const updated = list[0] || {
      id: input.userId,
      username: nextUsername,
      displayName: nextDisplayName,
      role: 'super_admin' as const,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    return { ok: true, user: updated };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Update failed.' };
  }
}

async function resolveRecoveryUser(input: {
  accessToken?: string;
  tokenHash?: string;
}): Promise<{ id: string; email?: string; error?: string }> {
  const pub = getSupabasePublicClient();
  if (input.accessToken) {
    const { data, error } = await pub.auth.getUser(input.accessToken);
    if (error || !data.user) {
      return { id: '', error: error?.message || 'Recovery link expired or invalid.' };
    }
    return { id: data.user.id, email: data.user.email || undefined };
  }
  if (input.tokenHash) {
    const { data, error } = await pub.auth.verifyOtp({
      token_hash: input.tokenHash,
      type: 'recovery',
    });
    if (error || !data.user) {
      return { id: '', error: error?.message || 'Recovery link expired or invalid.' };
    }
    return { id: data.user.id, email: data.user.email || undefined };
  }
  return { id: '', error: 'Missing recovery token.' };
}

export async function sendAdminPasswordResetByUsername(input: {
  username: string;
  redirectTo: string;
}): Promise<{ configured: boolean; sent: boolean; error?: string }> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasPublishableKey || !cfg.hasSecretKey) {
    return { configured: false, sent: false, error: 'Supabase authentication is not configured.' };
  }
  try {
    const resolved = await resolveAuthEmailByUsername(input.username);
    if (!resolved.email) {
      // Uniform non-enumerating success response
      return { configured: true, sent: true };
    }
    const client = getSupabasePublicClient();
    const { error } = await client.auth.resetPasswordForEmail(resolved.email, {
      redirectTo: input.redirectTo,
    });
    if (error) {
      return { configured: true, sent: false, error: error.message };
    }
    return { configured: true, sent: true };
  } catch (err) {
    return {
      configured: true,
      sent: false,
      error: err instanceof Error ? err.message : 'Admin password reset failed.',
    };
  }
}

export async function updateAdminPasswordWithSupabaseToken(input: {
  accessToken?: string;
  tokenHash?: string;
  newPassword: string;
}): Promise<{
  ok: boolean;
  email?: string;
  supabaseUserId?: string;
  username?: string;
  role?: AdminRole;
  displayName?: string;
  error?: string;
}> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasPublishableKey || !cfg.hasSecretKey) {
    return { ok: false, error: 'Supabase admin credentials are not configured on server.' };
  }
  try {
    const resolved = await resolveRecoveryUser({
      accessToken: input.accessToken,
      tokenHash: input.tokenHash,
    });
    if (!resolved.id) {
      return { ok: false, error: resolved.error || 'Recovery link expired or invalid.' };
    }

    const verified = await verifySupabaseSuperAdminByUserId(resolved.id);
    if (!verified.valid) {
      return { ok: false, error: verified.error || 'Only the primary SUPER_ADMIN account is authorized.' };
    }

    const admin = getSupabaseAdminClient();
    const { error: updErr } = await admin.auth.admin.updateUserById(resolved.id, {
      password: input.newPassword,
      email_confirm: true,
    });
    if (updErr) {
      return { ok: false, error: updErr.message };
    }

    return {
      ok: true,
      email: verified.email || resolved.email,
      supabaseUserId: resolved.id,
      username: verified.username || 'abraz',
      role: 'super_admin',
      displayName: verified.displayName,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update administrator password.',
    };
  }
}

export async function fetchAllSupabaseClients(): Promise<ClientAccountPublic[]> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return [];
  try {
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin
      .from('customers')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);
    if (error || !data) return [];
    return data
      .filter((row) => Boolean(row.email))
      .map((row) => ({
        id: `cli-sb-${String(row.id)}`,
        supabaseUserId: row.user_id ? String(row.user_id) : undefined,
        fullName: String(row.full_name || ''),
        companyName: row.company_name ? String(row.company_name) : undefined,
        phone: String(row.phone || ''),
        email: String(row.email).toLowerCase(),
        gender: row.gender === 'female' ? 'female' : 'male',
        dateOfBirth: row.date_of_birth ? String(row.date_of_birth).slice(0, 10) : '',
        address: String(row.address || ''),
        country: row.country ? String(row.country) : 'Iraq',
        city: row.city ? String(row.city) : '',
        approximateLocation: row.approx_location || null,
        deviceType: row.device_type ? String(row.device_type) : undefined,
        osName: row.os_name ? String(row.os_name) : undefined,
        browserName: row.browser_name ? String(row.browser_name) : undefined,
        trafficSource: row.traffic_source ? String(row.traffic_source) : undefined,
        firstVisitAt: row.first_visit_at ? String(row.first_visit_at) : undefined,
        lastVisitAt: row.last_visit_at ? String(row.last_visit_at) : undefined,
        requestTypes: Array.isArray(row.request_types) ? row.request_types : [],
        segment: row.segment || 'lead',
        tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
        emailVerified: Boolean(row.email_verified),
        verifiedAt: row.verified_at ? String(row.verified_at) : undefined,
        source:
          row.source === 'service_request'
            ? 'service_request'
            : row.source === 'website_crm'
            ? 'website_crm'
            : 'client_portal',
        isActive: row.status !== 'archived',
        adminNotes: row.notes ? String(row.notes) : '',
        createdAt: row.created_at ? String(row.created_at) : new Date().toISOString(),
        updatedAt: row.updated_at ? String(row.updated_at) : undefined,
      }));
  } catch {
    return [];
  }
}

export async function syncClientToSupabaseCustomer(clientRecord: ClientAccountPublic): Promise<boolean> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return false;
  try {
    const admin = getSupabaseAdminClient();
    const normalizedEmail = clientRecord.email.trim().toLowerCase();

    if (clientRecord.supabaseUserId) {
      await admin
        .from('user_roles')
        .upsert(
          { user_id: clientRecord.supabaseUserId, role: 'CLIENT' },
          { onConflict: 'user_id,role', ignoreDuplicates: true }
        );
    }

    const { data: existing } = await admin
      .from('customers')
      .select('id')
      .ilike('email', normalizedEmail)
      .limit(1);

    const basePayload = {
      user_id: clientRecord.supabaseUserId || null,
      full_name: clientRecord.fullName,
      company_name: clientRecord.companyName || null,
      customer_type: clientRecord.companyName ? 'Company' : 'Individual',
      email: normalizedEmail,
      phone: clientRecord.phone,
      whatsapp: clientRecord.phone,
      country: clientRecord.country || 'Iraq',
      city: clientRecord.city || null,
      address: clientRecord.address,
      source: clientRecord.source,
      notes: clientRecord.adminNotes || '',
      status: clientRecord.isActive ? 'active' : 'archived',
    };

    const extendedPayload = {
      ...basePayload,
      gender: clientRecord.gender,
      date_of_birth: clientRecord.dateOfBirth || null,
      email_verified: Boolean(clientRecord.emailVerified),
      verified_at: clientRecord.verifiedAt || null,
    };

    const crmPayload = {
      ...extendedPayload,
      approx_location: clientRecord.approximateLocation ?? null,
      device_type: clientRecord.deviceType || '',
      os_name: clientRecord.osName || '',
      browser_name: clientRecord.browserName || '',
      traffic_source: clientRecord.trafficSource || 'direct',
      first_visit_at: clientRecord.firstVisitAt || clientRecord.createdAt || null,
      last_visit_at: clientRecord.lastVisitAt || null,
      request_types: clientRecord.requestTypes || [],
      segment: clientRecord.segment || 'lead',
      tags: clientRecord.tags || [],
    };

    if (existing && existing.length > 0) {
      const targetId = existing[0].id;
      const { error: crmErr } = await admin.from('customers').update(crmPayload).eq('id', targetId);
      if (!crmErr) return true;
      const { error: extErr } = await admin.from('customers').update(extendedPayload).eq('id', targetId);
      if (!extErr) return true;
      const { error: baseErr } = await admin.from('customers').update(basePayload).eq('id', targetId);
      return !baseErr;
    } else {
      const { error: crmErr } = await admin.from('customers').insert(crmPayload);
      if (!crmErr) return true;
      const { error: extErr } = await admin.from('customers').insert(extendedPayload);
      if (!extErr) return true;
      const { error: baseErr } = await admin.from('customers').insert(basePayload);
      return !baseErr;
    }
  } catch {
    return false;
  }
}

export async function syncServiceRequestToSupabase(
  reqRecord: ServiceRequestRecord,
  linkedClient?: ClientAccountPublic
): Promise<boolean> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return false;
  try {
    const admin = getSupabaseAdminClient();
    const normalizedEmail = (reqRecord.customer.email || '').trim().toLowerCase();

    if (linkedClient && normalizedEmail) {
      await syncClientToSupabaseCustomer(linkedClient);
    }

    let customerId: string | null = null;
    if (normalizedEmail) {
      const { data: custRows } = await admin
        .from('customers')
        .select('id')
        .ilike('email', normalizedEmail)
        .limit(1);

      customerId = custRows?.[0]?.id || null;
      if (!customerId) {
        const { data: insertedCust } = await admin
          .from('customers')
          .insert({
            full_name: reqRecord.customer.fullName,
            company_name: reqRecord.customer.companyName || null,
            customer_type: reqRecord.customer.companyName ? 'Company' : 'Individual',
            email: normalizedEmail,
            phone: reqRecord.customer.phone,
            whatsapp: reqRecord.customer.whatsapp || reqRecord.customer.phone,
            country: reqRecord.customer.country || 'Iraq',
            city: reqRecord.customer.city || null,
            address: reqRecord.customer.address || null,
            source: reqRecord.submittedVia || 'platform',
            status: 'lead',
          })
          .select('id')
          .single();
        customerId = insertedCust?.id ? String(insertedCust.id) : null;
      }
    }

    const basePayload = {
      customer_id: customerId,
      requester_name: reqRecord.customer.fullName,
      requester_company: reqRecord.customer.companyName || null,
      requester_email: normalizedEmail || null,
      requester_phone: reqRecord.customer.phone,
      requester_whatsapp: reqRecord.customer.whatsapp || reqRecord.customer.phone,
      requester_country: reqRecord.customer.country || null,
      requester_city: reqRecord.customer.city || null,
      social_links: {
        instagram: reqRecord.customer.instagramUrl || '',
        x: reqRecord.customer.xUrl || '',
        facebook: reqRecord.customer.facebookUrl || '',
        whatsapp_channel: reqRecord.customer.whatsappChannelUrl || '',
        tiktok: reqRecord.customer.tiktokUrl || '',
        linkedin: reqRecord.customer.linkedinUrl || '',
      },
      service_category: reqRecord.serviceCategory || 'general',
      project_title: `${reqRecord.serviceNameSnapshot || reqRecord.serviceCategory || 'Service'} — ${
        reqRecord.customer.companyName || reqRecord.customer.fullName
      }`,
      project_description: reqRecord.generatedMessage || '',
      preferred_contact_method: reqRecord.customer.preferredContact || 'whatsapp',
      dynamic_details: {
        ...(reqRecord.dynamicDetails || {}),
        legacy_id: reqRecord.id,
        request_number: reqRecord.requestNumber || null,
        business_activity: reqRecord.businessActivity || null,
        service_name_snapshot: reqRecord.serviceNameSnapshot || null,
        project_id: reqRecord.projectId || null,
        project_name_snapshot: reqRecord.projectNameSnapshot || null,
        partner_id: reqRecord.partnerId || null,
        partner_name_snapshot: reqRecord.partnerNameSnapshot || null,
        source_type: reqRecord.sourceType || null,
        source_id: reqRecord.sourceId || null,
        source_label_snapshot: reqRecord.sourceLabelSnapshot || null,
        request_intent: reqRecord.requestIntent || null,
        expected_budget: reqRecord.expectedBudget || null,
        additional_notes: reqRecord.additionalNotes || null,
      },
      attachments: reqRecord.attachmentUrls || [],
      source: reqRecord.submittedVia || 'platform',
      status: 'New',
      internal_notes: reqRecord.internalNotes || '',
      created_at: reqRecord.createdAt,
    };

    const extendedPayload = {
      ...basePayload,
      request_number: reqRecord.requestNumber || null,
      business_activity: reqRecord.businessActivity || null,
      service_name_snapshot: reqRecord.serviceNameSnapshot || null,
      project_id: reqRecord.projectId || null,
      project_name_snapshot: reqRecord.projectNameSnapshot || null,
      partner_id: reqRecord.partnerId || null,
      partner_name_snapshot: reqRecord.partnerNameSnapshot || null,
      source_type: reqRecord.sourceType || null,
      source_id: reqRecord.sourceId || null,
      source_label_snapshot: reqRecord.sourceLabelSnapshot || null,
      request_intent: reqRecord.requestIntent || null,
      additional_notes: reqRecord.additionalNotes || null,
      idempotency_key: reqRecord.idempotencyKey || null,
    };

    const { error } = await admin.from('service_requests').insert(extendedPayload);
    if (!error) return true;

    // Fallback to legacy columns if migration 017 hasn't been executed on remote Supabase yet
    const { error: fallbackError } = await admin.from('service_requests').insert({
      ...basePayload,
      requester_email: normalizedEmail || '',
    });
    return !fallbackError;
  } catch {
    return false;
  }
}

export async function syncSiteRequestToSupabase(reqRecord: SiteRequestRecord): Promise<boolean> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return false;
  try {
    const admin = getSupabaseAdminClient();
    const requesterEmail = reqRecord.contactInfo?.email?.trim().toLowerCase() || null;
    let customerId: string | null = null;
    if (requesterEmail) {
      const { data: custRows } = await admin
        .from('customers')
        .select('id')
        .ilike('email', requesterEmail)
        .limit(1);
      customerId = custRows?.[0]?.id ? String(custRows[0].id) : null;
    }

    const baseRow = {
      request_number: reqRecord.requestNumber,
      request_type: reqRecord.requestType,
      requester_name: reqRecord.requesterName,
      requester_email: requesterEmail,
      requester_phone: reqRecord.contactInfo?.phone || null,
      contact_info: reqRecord.contactInfo || {},
      title: reqRecord.title,
      details: reqRecord.details || {},
      attachments: reqRecord.attachments || [],
      status: reqRecord.status,
      admin_notes: reqRecord.adminNotes || '',
      is_archived: Boolean(reqRecord.isArchived),
      payment_required: Boolean(reqRecord.paymentRequired),
      payment_amount: reqRecord.paymentAmount ?? null,
      payment_currency: reqRecord.paymentCurrency || 'USD',
      payment_method_code: reqRecord.paymentMethod || null,
      payment_status: reqRecord.paymentStatus,
      linked_entity_type: reqRecord.linkedEntityType || null,
      linked_entity_id: reqRecord.linkedEntityId || null,
      created_at: reqRecord.createdAt,
      updated_at: reqRecord.updatedAt,
    };

    const extendedRow = {
      ...baseRow,
      client_id: customerId,
      requester_company: reqRecord.contactInfo?.companyName || '',
      payment_method: reqRecord.paymentMethod || null,
      payment_receipt_url: reqRecord.paymentReceiptUrl || null,
      payment_notes: reqRecord.paymentNotes || '',
      consent_snapshot: reqRecord.consentSnapshot || {},
      device_info: reqRecord.deviceInfo || {},
      approx_location: reqRecord.approxLocation ?? null,
    };

    const { error: extErr } = await admin
      .from('site_requests')
      .upsert(extendedRow, { onConflict: 'request_number' });
    if (!extErr) return true;

    const { error: baseErr } = await admin
      .from('site_requests')
      .upsert(baseRow, { onConflict: 'request_number' });
    return !baseErr;
  } catch {
    return false;
  }
}

export async function syncPaymentMethodToSupabase(pm: PaymentMethodConfig): Promise<boolean> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return false;
  try {
    const admin = getSupabaseAdminClient();
    const code = pm.code === 'superqi' ? 'superqi' : 'zaincash';
    const { error } = await admin.from('payment_methods').upsert(
      {
        code,
        title_ar: pm.titleAr,
        title_en: pm.titleEn,
        is_enabled: pm.isEnabled,
        qr_image_url: pm.qrImageUrl || '',
        account_holder_name: pm.accountHolderName || '',
        wallet_number: pm.walletNumber || '',
        instructions_ar: pm.instructionsAr || '',
        instructions_en: pm.instructionsEn || '',
        display_order: pm.displayOrder || 1,
        updated_at: pm.updatedAt || new Date().toISOString(),
      },
      { onConflict: 'code' }
    );
    return !error;
  } catch {
    return false;
  }
}

async function resolveSupabaseCustomerIdByEmail(
  admin: SupabaseClient,
  email?: string
): Promise<string | null> {
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return null;
  const { data } = await admin
    .from('customers')
    .select('id')
    .ilike('email', normalized)
    .limit(1);
  return data?.[0]?.id ? String(data[0].id) : null;
}

export async function syncConsentRecordToSupabase(
  record: CookieConsentPreferences
): Promise<boolean> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return false;
  try {
    const admin = getSupabaseAdminClient();
    const customerId = await resolveSupabaseCustomerIdByEmail(admin, record.email);
    const normalizedEmail = record.email?.trim().toLowerCase() || null;

    const fullRow = {
      visitor_id: record.visitorId,
      customer_id: customerId,
      email: normalizedEmail,
      necessary: true,
      analytics: Boolean(record.analytics),
      preferences: Boolean(record.preferences),
      notifications_marketing: Boolean(record.notifications_marketing),
      geolocation_opt_in: Boolean(record.geolocationOptIn),
      consent_status: record.consentStatus || 'customized',
      consented_at: record.consentedAt || record.updatedAt || new Date().toISOString(),
      policy_version: record.policyVersion || '2026.12',
      updated_at: record.updatedAt || new Date().toISOString(),
    };

    const { error: upsertErr } = await admin
      .from('consent_records')
      .upsert(fullRow, { onConflict: 'visitor_id' });
    if (!upsertErr) return true;

    // Fallback for schemas before Migration 010
    const { data: existing } = await admin
      .from('consent_records')
      .select('id')
      .eq('visitor_id', record.visitorId)
      .limit(1);

    const legacyRow = {
      visitor_id: record.visitorId,
      customer_id: customerId,
      email: normalizedEmail,
      necessary: true,
      analytics: Boolean(record.analytics),
      preferences: Boolean(record.preferences),
      notifications_marketing: Boolean(record.notifications_marketing),
      geolocation_opt_in: Boolean(record.geolocationOptIn),
      policy_version: record.policyVersion || '2026.12',
      updated_at: record.updatedAt || new Date().toISOString(),
    };

    if (existing && existing.length > 0) {
      const { error } = await admin
        .from('consent_records')
        .update(legacyRow)
        .eq('id', existing[0].id);
      return !error;
    }
    const { error } = await admin.from('consent_records').insert(legacyRow);
    return !error;
  } catch {
    return false;
  }
}

export async function syncVisitorLogAndProfileToSupabase(
  log: VisitorLogRecord | null,
  profile: VisitorProfileSummary
): Promise<boolean> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return false;
  try {
    const admin = getSupabaseAdminClient();
    const customerId = await resolveSupabaseCustomerIdByEmail(admin, profile.email);
    let ok = true;

    const { error: profileErr } = await admin.from('visitor_profiles').upsert(
      {
        visitor_id: profile.visitorId,
        customer_id: customerId,
        email: profile.email?.trim().toLowerCase() || null,
        first_visit_at: profile.firstVisitAt,
        last_visit_at: profile.lastVisitAt,
        visit_count: profile.visitCount || 1,
        device_type: profile.deviceType || '',
        os_name: profile.osName || '',
        browser_name: profile.browserName || '',
        country: profile.country || '',
        city: profile.city || '',
        traffic_source: profile.trafficSource || 'direct',
        approx_location: profile.approxLocation ?? null,
        consent_status: profile.consentStatus || 'accepted_all',
        consented_at: profile.consentedAt || profile.firstVisitAt,
        updated_at: profile.updatedAt || new Date().toISOString(),
      },
      { onConflict: 'visitor_id' }
    );
    if (profileErr) ok = false;

    if (log && log.consentGranted === true) {
      const { error: logErr } = await admin.from('visitor_logs').insert({
        visitor_id: log.visitorId,
        customer_id: customerId,
        page_path: log.pagePath,
        traffic_source: log.trafficSource || 'direct',
        device_type: log.deviceType || '',
        os_name: log.osName || '',
        browser_name: log.browserName || '',
        country: log.country || '',
        city: log.city || '',
        consent_granted: true,
        visited_at: log.visitedAt,
      });
      if (logErr) ok = false;
    }

    return ok;
  } catch {
    return false;
  }
}

export async function syncPushSubscriptionToSupabase(
  sub: PushSubscriptionRecord
): Promise<boolean> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return false;
  try {
    const admin = getSupabaseAdminClient();
    const customerId = await resolveSupabaseCustomerIdByEmail(admin, sub.email);
    const { error } = await admin.from('push_subscriptions').upsert(
      {
        subscription_id: sub.subscriptionId,
        visitor_id: sub.visitorId || null,
        customer_id: customerId,
        email: sub.email?.trim().toLowerCase() || null,
        endpoint: sub.endpoint || '',
        device_type: sub.deviceType || '',
        browser_name: sub.browserName || '',
        os_name: sub.osName || '',
        status: sub.status === 'unsubscribed' ? 'unsubscribed' : 'active',
        preferences: sub.preferences,
        subscribed_at: sub.subscribedAt,
        unsubscribed_at: sub.unsubscribedAt || null,
        updated_at: sub.updatedAt || new Date().toISOString(),
      },
      { onConflict: 'subscription_id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function uploadFileToSupabaseStorage(input: {
  bucket:
    | 'team-avatars'
    | 'project-assets'
    | 'team-resumes'
    | 'customer-attachments'
    | 'company-documents'
    | 'payment-qrs'
    | 'payment-receipts'
    | 'portfolio-public'
    | 'portfolio-internal';
  objectPath: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ uploaded: boolean; bucket?: string; path?: string; error?: string }> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) {
    return { uploaded: false };
  }
  try {
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin.storage
      .from(input.bucket)
      .upload(input.objectPath, input.buffer, {
        contentType: input.mimeType,
        upsert: true,
      });
    if (error) {
      return { uploaded: false, error: error.message };
    }
    return { uploaded: true, bucket: input.bucket, path: data?.path || input.objectPath };
  } catch (err) {
    return {
      uploaded: false,
      error: err instanceof Error ? err.message : 'Storage upload failed',
    };
  }
}

export async function fetchSupabaseVisitorsConsentAndPush(): Promise<{
  visitorProfiles: VisitorProfileSummary[];
  consentRecords: CookieConsentPreferences[];
  visitorLogs: VisitorLogRecord[];
  pushSubscriptions: PushSubscriptionRecord[];
}> {
  const empty = {
    visitorProfiles: [],
    consentRecords: [],
    visitorLogs: [],
    pushSubscriptions: [],
  };
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return empty;
  try {
    const admin = getSupabaseAdminClient();
    const [profilesRes, consentsRes, logsRes, pushRes] = await Promise.all([
      admin.from('visitor_profiles').select('*').order('last_visit_at', { ascending: false }).limit(500),
      admin.from('consent_records').select('*').order('updated_at', { ascending: false }).limit(500),
      admin.from('visitor_logs').select('*').order('visited_at', { ascending: false }).limit(500),
      admin.from('push_subscriptions').select('*').order('updated_at', { ascending: false }).limit(500),
    ]);

    const visitorProfiles: VisitorProfileSummary[] = (profilesRes.data || []).map((r) => ({
      visitorId: String(r.visitor_id),
      customerId: r.customer_id ? String(r.customer_id) : undefined,
      email: r.email ? String(r.email).toLowerCase() : undefined,
      firstVisitAt: String(r.first_visit_at || r.created_at || new Date().toISOString()),
      lastVisitAt: String(r.last_visit_at || r.updated_at || new Date().toISOString()),
      visitCount: Number(r.visit_count) || 1,
      deviceType: String(r.device_type || 'desktop'),
      osName: String(r.os_name || ''),
      browserName: String(r.browser_name || ''),
      country: r.country ? String(r.country) : undefined,
      city: r.city ? String(r.city) : undefined,
      trafficSource: String(r.traffic_source || 'direct'),
      approxLocation: r.approx_location || null,
      consentStatus: (r.consent_status || 'customized') as VisitorProfileSummary['consentStatus'],
      consentedAt: r.consented_at ? String(r.consented_at) : undefined,
      updatedAt: String(r.updated_at || new Date().toISOString()),
    }));

    const consentRecords: CookieConsentPreferences[] = (consentsRes.data || []).map((r) => ({
      visitorId: String(r.visitor_id),
      necessary: true,
      analytics: Boolean(r.analytics),
      preferences: Boolean(r.preferences),
      notifications_marketing: Boolean(r.notifications_marketing),
      geolocationOptIn: Boolean(r.geolocation_opt_in),
      consentStatus: (r.consent_status ||
        (r.analytics && r.preferences && r.notifications_marketing
          ? 'accepted_all'
          : !r.analytics && !r.preferences && !r.notifications_marketing
          ? 'rejected_non_essential'
          : 'customized')) as CookieConsentPreferences['consentStatus'],
      consentedAt: String(r.consented_at || r.created_at || r.updated_at || new Date().toISOString()),
      policyVersion: String(r.policy_version || '2026.12'),
      email: r.email ? String(r.email).toLowerCase() : undefined,
      customerId: r.customer_id ? String(r.customer_id) : undefined,
      updatedAt: String(r.updated_at || new Date().toISOString()),
    }));

    const visitorLogs: VisitorLogRecord[] = (logsRes.data || []).map((r) => ({
      id: String(r.id),
      visitorId: String(r.visitor_id),
      clientId: r.customer_id ? String(r.customer_id) : undefined,
      pagePath: String(r.page_path || '/'),
      trafficSource: String(r.traffic_source || 'direct'),
      deviceType: String(r.device_type || ''),
      osName: String(r.os_name || ''),
      browserName: String(r.browser_name || ''),
      country: r.country ? String(r.country) : undefined,
      city: r.city ? String(r.city) : undefined,
      consentGranted: true,
      visitedAt: String(r.visited_at || new Date().toISOString()),
    }));

    const pushSubscriptions: PushSubscriptionRecord[] = (pushRes.data || []).map((r) => ({
      id: String(r.id),
      subscriptionId: String(r.subscription_id),
      visitorId: r.visitor_id ? String(r.visitor_id) : undefined,
      clientId: r.customer_id ? String(r.customer_id) : undefined,
      email: r.email ? String(r.email).toLowerCase() : undefined,
      endpoint: r.endpoint ? String(r.endpoint) : undefined,
      deviceType: String(r.device_type || ''),
      browserName: String(r.browser_name || ''),
      osName: String(r.os_name || ''),
      status: r.status === 'unsubscribed' ? 'unsubscribed' : 'active',
      preferences: {
        orderStatus: r.preferences?.orderStatus !== false,
        bookingConfirmations: r.preferences?.bookingConfirmations !== false,
        serviceUpdates: r.preferences?.serviceUpdates !== false,
        orderCompletion: r.preferences?.orderCompletion !== false,
        offersAndUpdates: Boolean(r.preferences?.offersAndUpdates === true),
      },
      subscribedAt: String(r.subscribed_at || new Date().toISOString()),
      unsubscribedAt: r.unsubscribed_at ? String(r.unsubscribed_at) : undefined,
      updatedAt: String(r.updated_at || new Date().toISOString()),
    }));

    return { visitorProfiles, consentRecords, visitorLogs, pushSubscriptions };
  } catch {
    return empty;
  }
}

export async function syncContentSocialLinksToSupabase(
  entityType: string,
  entityId: string,
  links: Array<{
    platform: string;
    url: string;
    label?: string;
    linkKind: string;
    displayOrder: number;
    isActive: boolean;
  }>
): Promise<boolean> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return false;
  try {
    const admin = getSupabaseAdminClient();
    await admin
      .from('content_social_links')
      .delete()
      .eq('entity_type', entityType)
      .eq('entity_id', entityId);

    if (links.length === 0) return true;
    const rows = links.map((lnk, idx) => ({
      entity_type: entityType,
      entity_id: entityId,
      platform: lnk.platform,
      url: lnk.url,
      label: lnk.label || null,
      link_kind: lnk.linkKind || 'social',
      display_order: Number.isFinite(lnk.displayOrder) ? lnk.displayOrder : idx,
      is_active: lnk.isActive !== false,
    }));
    const { error } = await admin.from('content_social_links').insert(rows);
    return !error;
  } catch {
    return false;
  }
}

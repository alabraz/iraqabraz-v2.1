import express from 'express';
import {
  createAdminSession,
  createTeamSession,
  isValidUsername,
  normalizeUsername,
  registerTeamLiveVerifier,
  requireAuth,
  requireTeamAuth,
  revokeTeamSessionToken,
  type AuthenticatedRequest,
  type AuthenticatedTeamRequest,
} from './auth.ts';
import {
  getSupabaseAdminClient,
  getSupabaseConfigStatus,
  getSupabasePublicClient,
  verifySupabaseSuperAdminByUserId,
} from './supabase.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SAFE_AVATAR_URL_REGEX = /^(https?:\/\/|\/uploads\/|\/assets\/)/i;

const FORBIDDEN_SELF_EDIT_KEYS = new Set([
  'role',
  'roles',
  'status',
  'membership_status',
  'permissions',
  'user_id',
  'userId',
  'auth_user_id',
  'authUserId',
  'email',
  'email_verified',
  'emailVerified',
  'username',
  'is_public',
  'isPublic',
  'display_order',
  'displayOrder',
  'id',
]);

function slugifyUsername(base: string): string {
  const clean = base
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${clean || 'member'}-${Date.now().toString(36).slice(-4)}`;
}

function sanitizeAvatarUrl(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length > 500) return null;
  return SAFE_AVATAR_URL_REGEX.test(trimmed) ? trimmed : null;
}

export interface VerifiedTeamAccount {
  id: string;
  authUserId: string;
  username: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  jobTitle: string;
  bio: string;
  status: string;
}

export async function verifyActiveTeamMemberByAuthUserId(
  authUserId: string
): Promise<
  | { valid: true; account: VerifiedTeamAccount }
  | { valid: false; statusCode: number; error: string }
> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) {
    return {
      valid: false,
      statusCode: 503,
      error: 'Supabase authentication is not configured on the server.',
    };
  }

  try {
    const admin = getSupabaseAdminClient();

    const [{ data: roleRow, error: roleErr }, { data: profileRow, error: profileErr }, { data: memberRow, error: memberErr }] =
      await Promise.all([
        admin
          .from('user_roles')
          .select('role')
          .eq('user_id', authUserId)
          .eq('role', 'TEAM_MEMBER')
          .maybeSingle(),
        admin
          .from('profiles')
          .select('id, email, full_name, is_active')
          .eq('id', authUserId)
          .maybeSingle(),
        admin
          .from('team_members')
          .select('id, auth_user_id, user_id, username, email, full_name, avatar_url, profile_photo, job_title, bio, biography, status, membership_status')
          .or(`auth_user_id.eq.${authUserId},user_id.eq.${authUserId}`)
          .maybeSingle(),
      ]);

    if (roleErr || !roleRow) {
      return { valid: false, statusCode: 403, error: 'Account does not hold TEAM_MEMBER authorization.' };
    }
    if (profileErr || !profileRow || profileRow.is_active === false) {
      return { valid: false, statusCode: 403, error: 'Account profile is disabled.' };
    }
    if (memberErr || !memberRow) {
      return { valid: false, statusCode: 403, error: 'No team member record is linked to this account.' };
    }

    const effectiveStatus = String(memberRow.status || memberRow.membership_status || 'active');
    if (effectiveStatus !== 'active' || String(memberRow.membership_status || 'active') !== 'active') {
      return { valid: false, statusCode: 403, error: 'Team member account is suspended or archived.' };
    }

    return {
      valid: true,
      account: {
        id: String(memberRow.id),
        authUserId,
        username: String(memberRow.username || profileRow.email?.split('@')[0] || 'member'),
        email: String(memberRow.email || profileRow.email || ''),
        fullName: String(memberRow.full_name || profileRow.full_name || ''),
        avatarUrl: memberRow.avatar_url || memberRow.profile_photo || null,
        jobTitle: String(memberRow.job_title || ''),
        bio: String(memberRow.bio || memberRow.biography || ''),
        status: effectiveStatus,
      },
    };
  } catch {
    return {
      valid: false,
      statusCode: 503,
      error: 'Unable to verify team member authorization right now.',
    };
  }
}

export async function resolveAuthorizedIdentityBySupabaseAccessToken(
  accessToken: string
): Promise<
  | {
      ok: true;
      identity:
        | {
            role: 'super_admin';
            supabaseUserId: string;
            username: string;
            displayName: string;
            email: string;
          }
        | {
            role: 'team_member';
            supabaseUserId: string;
            username: string;
            displayName: string;
            email: string;
            teamMemberId: string;
          };
    }
  | { ok: false; statusCode: number; error: string }
> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) {
    return {
      ok: false,
      statusCode: 503,
      error: 'Supabase authentication is not configured on the server.',
    };
  }

  try {
    const admin = getSupabaseAdminClient();
    const { data, error } = await admin.auth.getUser(accessToken);
    if (error || !data?.user?.id) {
      return { ok: false, statusCode: 401, error: 'Invalid or expired Google authentication token.' };
    }

    const userId = data.user.id;
    const email = (data.user.email || '').trim().toLowerCase();

    // 1. Check sole SUPER_ADMIN first
    const superCheck = await verifySupabaseSuperAdminByUserId(userId);
    if (superCheck.valid && superCheck.userId) {
      return {
        ok: true,
        identity: {
          role: 'super_admin',
          supabaseUserId: superCheck.userId,
          username: superCheck.username || 'abraz',
          displayName: superCheck.displayName || 'ABRAZ Super Administrator',
          email: superCheck.email || email,
        },
      };
    }

    // 2. Check active TEAM_MEMBER
    const teamCheck = await verifyActiveTeamMemberByAuthUserId(userId);
    if (teamCheck.valid) {
      return {
        ok: true,
        identity: {
          role: 'team_member',
          supabaseUserId: teamCheck.account.authUserId,
          username: teamCheck.account.username,
          displayName: teamCheck.account.fullName || teamCheck.account.username,
          email: teamCheck.account.email || email,
          teamMemberId: teamCheck.account.id,
        },
      };
    }

    return {
      ok: false,
      statusCode: 403,
      error: 'This Google account is not authorized to access ABRAZ.',
    };
  } catch {
    return { ok: false, statusCode: 503, error: 'Failed verifying Google account identity.' };
  }
}

export function createTeamAuthRouter(): express.Router {
  const router = express.Router();

  registerTeamLiveVerifier(async (supabaseUserId: string) => {
    const check = await verifyActiveTeamMemberByAuthUserId(supabaseUserId);
    if (!check.valid) return { valid: false, statusCode: check.statusCode, error: check.error };
    return { valid: true, status: check.account.status };
  });

  // ---- SUPER_ADMIN Google Sign-In (never grants access to non-SUPER_ADMIN!) ----
  router.post('/api/auth/google', async (req, res) => {
    const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
    if (!accessToken) {
      return res.status(400).json({ error: 'Google access token is required.' });
    }
    const cfg = getSupabaseConfigStatus();
    if (!cfg.hasUrl || !cfg.hasSecretKey) {
      return res.status(503).json({
        error: 'Supabase authentication is not configured on the server.',
      });
    }
    try {
      const admin = getSupabaseAdminClient();
      const { data, error } = await admin.auth.getUser(accessToken);
      if (error || !data?.user?.id) {
        return res.status(401).json({ error: 'Invalid or expired Google session.' });
      }
      const verified = await verifySupabaseSuperAdminByUserId(data.user.id);
      if (!verified.valid || !verified.userId) {
        return res.status(403).json({
          error: 'This Google account is not authorized as the primary ABRAZ administrator.',
        });
      }
      const session = await createAdminSession({
        supabaseUserId: verified.userId,
        username: verified.username || 'abraz',
        displayName: verified.displayName || 'ABRAZ Super Administrator',
        ipAddress: req.ip,
        userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '',
      });
      return res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: {
          id: verified.userId,
          username: verified.username || 'abraz',
          displayName: verified.displayName || 'ABRAZ Super Administrator',
          role: 'super_admin',
        },
      });
    } catch {
      return res.status(503).json({ error: 'Unable to verify Google administrator login.' });
    }
  });

  // ---- ADMIN-ONLY Team Account Management (requireAuth() -> SUPER_ADMIN ONLY) ----
  router.get('/api/admin/team-accounts', requireAuth(), async (_req: AuthenticatedRequest, res) => {
    const cfg = getSupabaseConfigStatus();
    if (!cfg.hasUrl || !cfg.hasSecretKey) {
      return res.status(503).json({
        error: 'Supabase server key (SUPABASE_SECRET_KEY) is not configured.',
        accounts: [],
      });
    }
    try {
      const admin = getSupabaseAdminClient();
      const { data, error } = await admin
        .from('team_members')
        .select('id, auth_user_id, user_id, username, email, full_name, avatar_url, profile_photo, job_title, bio, biography, status, membership_status, created_at, updated_at')
        .order('created_at', { ascending: false });
      if (error) {
        return res.status(500).json({ error: 'Failed loading team accounts.' });
      }
      const accounts = (data || []).map((row) => ({
        id: row.id,
        authUserId: row.auth_user_id || row.user_id || null,
        username: row.username || '',
        email: row.email || '',
        fullName: row.full_name || '',
        avatarUrl: row.avatar_url || row.profile_photo || '',
        jobTitle: row.job_title || '',
        bio: row.bio || row.biography || '',
        status: row.status || row.membership_status || 'active',
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
      return res.json({ accounts });
    } catch {
      return res.status(503).json({ error: 'Unable to fetch team accounts from Supabase.' });
    }
  });

  router.post('/api/admin/team-accounts', requireAuth(), async (req: AuthenticatedRequest, res) => {
    const cfg = getSupabaseConfigStatus();
    if (!cfg.hasUrl || !cfg.hasSecretKey) {
      return res.status(503).json({ error: 'Supabase server key (SUPABASE_SECRET_KEY) is not configured.' });
    }

    const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const username = normalizeUsername(req.body?.username || '');
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const jobTitle = typeof req.body?.jobTitle === 'string' ? req.body.jobTitle.trim() : '';
    const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim() : '';
    const avatarUrl = sanitizeAvatarUrl(req.body?.avatarUrl);
    const status = req.body?.status === 'suspended' || req.body?.status === 'archived' ? req.body.status : 'active';

    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Full name is required (min 2 characters).' });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: 'Valid email address is required.' });
    }
    if (!isValidUsername(username)) {
      return res.status(400).json({ error: 'Username must be 3-32 characters (letters, numbers, ., _, -).' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    try {
      const admin = getSupabaseAdminClient();

      // Prevent duplicate email or username
      const { data: existing } = await admin
        .from('team_members')
        .select('id, email, username')
        .or(`email.eq.${email},username.eq.${username}`)
        .maybeSingle();
      if (existing) {
        return res.status(409).json({
          error:
            existing.username === username
              ? 'Username is already taken.'
              : 'Email address is already linked to a team member.',
        });
      }

      // Create user in Supabase Auth (authoritative password storage — zero parallel password DB!)
      const { data: authCreated, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: {
          full_name: fullName,
          account_type: 'team_member',
        },
      });
      if (createErr || !authCreated?.user?.id) {
        return res.status(400).json({ error: createErr?.message || 'Could not create Supabase Auth user.' });
      }
      const newAuthUserId = authCreated.user.id;

      // Ensure profile row exists & assign strictly TEAM_MEMBER role (never SUPER_ADMIN!)
      await admin.from('profiles').upsert({
        id: newAuthUserId,
        email,
        full_name: fullName,
        is_active: status === 'active',
      });

      const { error: roleErr } = await admin.from('user_roles').insert({
        user_id: newAuthUserId,
        role: 'TEAM_MEMBER',
        assigned_by: req.adminSession!.supabaseUserId,
      });
      if (roleErr) {
        await admin.auth.admin.deleteUser(newAuthUserId).catch(() => {});
        return res.status(500).json({ error: 'Failed assigning TEAM_MEMBER role.' });
      }

      const { data: inserted, error: insertErr } = await admin
        .from('team_members')
        .insert({
          auth_user_id: newAuthUserId,
          user_id: newAuthUserId,
          slug: slugifyUsername(username),
          full_name: fullName,
          email,
          username,
          avatar_url: avatarUrl || null,
          profile_photo: avatarUrl || null,
          job_title: jobTitle,
          bio,
          biography: bio,
          status,
          membership_status: status === 'active' ? 'active' : status === 'suspended' ? 'suspended' : 'archived',
          is_public: false,
        })
        .select('id, auth_user_id, username, email, full_name, avatar_url, job_title, bio, status, created_at')
        .single();

      if (insertErr) {
        await admin.auth.admin.deleteUser(newAuthUserId).catch(() => {});
        return res.status(500).json({ error: insertErr.message || 'Failed saving team member record.' });
      }

      return res.status(201).json({
        account: {
          id: inserted.id,
          authUserId: inserted.auth_user_id,
          username: inserted.username,
          email: inserted.email,
          fullName: inserted.full_name,
          avatarUrl: inserted.avatar_url || '',
          jobTitle: inserted.job_title || '',
          bio: inserted.bio || '',
          status: inserted.status,
          createdAt: inserted.created_at,
        },
      });
    } catch {
      return res.status(503).json({ error: 'Unable to create team account right now.' });
    }
  });

  router.patch('/api/admin/team-accounts/:id', requireAuth(), async (req: AuthenticatedRequest, res) => {
    const cfg = getSupabaseConfigStatus();
    if (!cfg.hasUrl || !cfg.hasSecretKey) {
      return res.status(503).json({ error: 'Supabase server key is not configured.' });
    }
    const id = req.params.id;
    try {
      const admin = getSupabaseAdminClient();
      const { data: current, error: findErr } = await admin
        .from('team_members')
        .select('id, auth_user_id, user_id')
        .eq('id', id)
        .maybeSingle();
      if (findErr || !current) {
        return res.status(404).json({ error: 'Team member account not found.' });
      }

      const authUserId = current.auth_user_id || current.user_id;
      const updatePayload: Record<string, unknown> = {};
      if (typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2) {
        updatePayload.full_name = req.body.fullName.trim();
      }
      if (typeof req.body?.jobTitle === 'string') {
        updatePayload.job_title = req.body.jobTitle.trim();
      }
      if (typeof req.body?.bio === 'string') {
        const b = req.body.bio.trim();
        updatePayload.bio = b;
        updatePayload.biography = b;
      }
      const nextAvatar = sanitizeAvatarUrl(req.body?.avatarUrl);
      if (nextAvatar !== undefined) {
        updatePayload.avatar_url = nextAvatar;
        updatePayload.profile_photo = nextAvatar;
      }
      if (req.body?.status === 'active' || req.body?.status === 'suspended' || req.body?.status === 'archived') {
        updatePayload.status = req.body.status;
        updatePayload.membership_status = req.body.status;
        if (authUserId) {
          await admin.from('profiles').update({ is_active: req.body.status === 'active' }).eq('id', authUserId);
        }
      }

      if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
        if (req.body.newPassword.length < 8) {
          return res.status(400).json({ error: 'New password must be at least 8 characters.' });
        }
        if (authUserId) {
          const { error: pwdErr } = await admin.auth.admin.updateUserById(authUserId, {
            password: req.body.newPassword,
          });
          if (pwdErr) return res.status(400).json({ error: pwdErr.message });
        }
      }

      if (Object.keys(updatePayload).length > 0) {
        const { error: updErr } = await admin.from('team_members').update(updatePayload).eq('id', id);
        if (updErr) return res.status(500).json({ error: updErr.message });
      }

      const { data: updated } = await admin
        .from('team_members')
        .select('id, auth_user_id, username, email, full_name, avatar_url, job_title, bio, status, updated_at')
        .eq('id', id)
        .single();

      return res.json({
        account: {
          id: updated?.id,
          authUserId: updated?.auth_user_id,
          username: updated?.username || '',
          email: updated?.email || '',
          fullName: updated?.full_name || '',
          avatarUrl: updated?.avatar_url || '',
          jobTitle: updated?.job_title || '',
          bio: updated?.bio || '',
          status: updated?.status || 'active',
          updatedAt: updated?.updated_at,
        },
      });
    } catch {
      return res.status(503).json({ error: 'Failed updating team member account.' });
    }
  });

  router.delete('/api/admin/team-accounts/:id', requireAuth(), async (req: AuthenticatedRequest, res) => {
    const cfg = getSupabaseConfigStatus();
    if (!cfg.hasUrl || !cfg.hasSecretKey) {
      return res.status(503).json({ error: 'Supabase server key is not configured.' });
    }
    const id = req.params.id;
    try {
      const admin = getSupabaseAdminClient();
      const { data: current } = await admin
        .from('team_members')
        .select('id, auth_user_id, user_id')
        .eq('id', id)
        .maybeSingle();
      if (!current) return res.status(404).json({ error: 'Account not found.' });

      await admin
        .from('team_members')
        .update({ status: 'suspended', membership_status: 'suspended' })
        .eq('id', id);

      const authUserId = current.auth_user_id || current.user_id;
      if (authUserId) {
        await admin.from('profiles').update({ is_active: false }).eq('id', authUserId);
      }
      return res.json({ ok: true, status: 'suspended' });
    } catch {
      return res.status(503).json({ error: 'Failed suspending team member account.' });
    }
  });

  // ---- TEAM_MEMBER Auth Endpoints ----
  router.post('/api/team/auth/login', async (req, res) => {
    const cfg = getSupabaseConfigStatus();
    if (!cfg.hasUrl || !cfg.hasSecretKey) {
      return res.status(503).json({
        error: 'Supabase authentication is not configured on the server.',
      });
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!EMAIL_REGEX.test(email) || !password) {
      return res.status(400).json({ error: 'Valid email and password are required.' });
    }

    try {
      const pub = getSupabasePublicClient();
      const { data, error } = await pub.auth.signInWithPassword({ email, password });
      if (error || !data?.user?.id) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const verified = await verifyActiveTeamMemberByAuthUserId(data.user.id);
      if (!verified.valid) {
        return res.status(verified.statusCode).json({ error: verified.error });
      }

      const session = createTeamSession({
        supabaseUserId: verified.account.authUserId,
        memberId: verified.account.id,
        username: verified.account.username,
        email: verified.account.email,
        fullName: verified.account.fullName,
      });

      return res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: {
          ...verified.account,
          role: 'team_member' as const,
        },
      });
    } catch {
      return res.status(503).json({ error: 'Unable to sign in right now.' });
    }
  });

  router.post('/api/team/auth/google', async (req, res) => {
    const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';
    if (!accessToken) {
      return res.status(400).json({ error: 'Google access token is required.' });
    }

    const cfg = getSupabaseConfigStatus();
    if (!cfg.hasUrl || !cfg.hasSecretKey) {
      return res.status(503).json({ error: 'Supabase authentication is not configured on the server.' });
    }

    try {
      const admin = getSupabaseAdminClient();
      const { data, error } = await admin.auth.getUser(accessToken);
      if (error || !data?.user?.id) {
        return res.status(401).json({ error: 'Invalid or expired Google session.' });
      }
      const verified = await verifyActiveTeamMemberByAuthUserId(data.user.id);
      if (!verified.valid) {
        return res.status(verified.statusCode).json({ error: verified.error });
      }

      const session = createTeamSession({
        supabaseUserId: verified.account.authUserId,
        memberId: verified.account.id,
        username: verified.account.username,
        email: verified.account.email,
        fullName: verified.account.fullName,
      });

      return res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: {
          ...verified.account,
          role: 'team_member' as const,
        },
      });
    } catch {
      return res.status(503).json({ error: 'Unable to verify Google login.' });
    }
  });

  router.post('/api/team/auth/forgot-password', async (req, res) => {
    const cfg = getSupabaseConfigStatus();
    if (!cfg.hasUrl || !cfg.hasPublishableKey) {
      return res.status(503).json({ error: 'Supabase authentication is not configured.' });
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    try {
      const pub = getSupabasePublicClient();
      const origin = `${req.protocol}://${req.get('host')}`;
      await pub.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/team/login?recovery=1` });
      // Always respond generically to avoid email enumeration
      return res.json({ ok: true });
    } catch {
      return res.json({ ok: true });
    }
  });

  router.post('/api/team/auth/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (token) revokeTeamSessionToken(token);
    return res.json({ ok: true });
  });

  // ---- TEAM_MEMBER Self-Service Profile (ONLY own allowed fields!) ----
  router.get('/api/team/me', requireTeamAuth(), async (req: AuthenticatedTeamRequest, res) => {
    const verified = await verifyActiveTeamMemberByAuthUserId(req.teamSession!.supabaseUserId);
    if (!verified.valid) {
      return res.status(verified.statusCode).json({ error: verified.error });
    }
    return res.json({
      user: {
        ...verified.account,
        role: 'team_member' as const,
      },
    });
  });

  router.patch('/api/team/me', requireTeamAuth(), async (req: AuthenticatedTeamRequest, res) => {
    const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    // Reject any attempt to touch privileged RBAC/account columns
    const attemptedForbidden = Object.keys(body).filter((k) => FORBIDDEN_SELF_EDIT_KEYS.has(k));
    if (attemptedForbidden.length > 0) {
      return res.status(403).json({
        error: `Forbidden field(s): ${attemptedForbidden.join(', ')}. You may only update your own allowed profile details.`,
      });
    }

    const updatePayload: Record<string, unknown> = {};
    if (typeof body.fullName === 'string') {
      const n = body.fullName.trim();
      if (n.length < 2 || n.length > 120) {
        return res.status(400).json({ error: 'Full name must be between 2 and 120 characters.' });
      }
      updatePayload.full_name = n;
    }
    if (typeof body.jobTitle === 'string') {
      updatePayload.job_title = body.jobTitle.trim().slice(0, 120);
    }
    if (typeof body.bio === 'string') {
      const b = body.bio.trim().slice(0, 1000);
      updatePayload.bio = b;
      updatePayload.biography = b;
    }
    const avatarUrl = sanitizeAvatarUrl(body.avatarUrl);
    if (avatarUrl !== undefined) {
      updatePayload.avatar_url = avatarUrl;
      updatePayload.profile_photo = avatarUrl;
    }

    if (Object.keys(updatePayload).length === 0) {
      return res.status(400).json({ error: 'No editable fields provided.' });
    }

    try {
      const admin = getSupabaseAdminClient();
      const { error } = await admin
        .from('team_members')
        .update(updatePayload)
        .eq('id', req.teamSession!.memberId)
        .or(`auth_user_id.eq.${req.teamSession!.supabaseUserId},user_id.eq.${req.teamSession!.supabaseUserId}`);
      if (error) {
        return res.status(500).json({ error: error.message });
      }
      if (updatePayload.full_name) {
        await admin
          .from('profiles')
          .update({ full_name: updatePayload.full_name })
          .eq('id', req.teamSession!.supabaseUserId);
      }

      const verified = await verifyActiveTeamMemberByAuthUserId(req.teamSession!.supabaseUserId);
      if (!verified.valid) {
        return res.status(verified.statusCode).json({ error: verified.error });
      }
      return res.json({
        user: {
          ...verified.account,
          role: 'team_member' as const,
        },
      });
    } catch {
      return res.status(503).json({ error: 'Failed updating profile.' });
    }
  });

  router.post('/api/team/me/password', requireTeamAuth(), async (req: AuthenticatedTeamRequest, res) => {
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }
    if (!currentPassword) {
      return res.status(400).json({ error: 'Current password is required.' });
    }

    try {
      // Re-verify current password via Supabase Auth before allowing change
      const pub = getSupabasePublicClient();
      const { error: verifyErr } = await pub.auth.signInWithPassword({
        email: req.teamSession!.email,
        password: currentPassword,
      });
      if (verifyErr) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }
      const admin = getSupabaseAdminClient();
      const { error: updateErr } = await admin.auth.admin.updateUserById(
        req.teamSession!.supabaseUserId,
        { password: newPassword }
      );
      if (updateErr) {
        return res.status(400).json({ error: updateErr.message });
      }
      return res.json({ ok: true });
    } catch {
      return res.status(503).json({ error: 'Unable to update password right now.' });
    }
  });

  return router;
}

import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { AdminRole, ClientAccountPublic, TeamPermission } from '../src/types/platform.ts';
import {
  checkAndTouchSupabaseAdminSession,
  persistSupabaseAdminSession,
  revokeSupabaseAdminSession,
  verifySupabaseSuperAdminByUserId,
} from './supabase.ts';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_FALLBACK_SECRET;
}

export const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,32}$/;
export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const ADMIN_SESSION_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours absolute lifetime
export const ADMIN_SESSION_IDLE_MS = 60 * 60 * 1000; // 60 minutes inactivity timeout
export const TEAM_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours absolute lifetime
export const TEAM_SESSION_IDLE_MS = 2 * 60 * 60 * 1000; // 2 hours inactivity timeout

export function normalizeUsername(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return USERNAME_REGEX.test(username);
}

export function isValidUuid(id: unknown): id is string {
  return typeof id === 'string' && UUID_REGEX.test(id.trim());
}

export interface StoredAdminRecord {
  id: string;
  username: string;
  email: string;
  displayName: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface SessionPayload {
  jti: string;
  supabaseUserId: string;
  userId: string;
  username: string;
  email: string;
  role: 'super_admin';
  displayName: string;
  iat: number;
  exp: number;
}

interface ActiveMemorySession {
  jti: string;
  supabaseUserId: string;
  username: string;
  expiresAt: number;
  lastSeenAt: number;
  revoked: boolean;
}

const activeSessions = new Map<string, ActiveMemorySession>();

function pruneExpiredMemorySessions(now: number): void {
  if (activeSessions.size < 50) return;
  for (const [id, entry] of activeSessions.entries()) {
    if (entry.revoked || entry.expiresAt <= now || now - entry.lastSeenAt > ADMIN_SESSION_IDLE_MS) {
      activeSessions.delete(id);
    }
  }
}

export async function createAdminSession(input: {
  supabaseUserId: string;
  username: string;
  displayName: string;
  ipAddress?: string;
  userAgent?: string;
}): Promise<{ token: string; expiresAt: string; jti: string }> {
  const now = Date.now();
  pruneExpiredMemorySessions(now);
  const jti = `sess_${crypto.randomBytes(24).toString('hex')}`;
  const exp = now + ADMIN_SESSION_TTL_MS;
  const expiresAtIso = new Date(exp).toISOString();

  activeSessions.set(jti, {
    jti,
    supabaseUserId: input.supabaseUserId,
    username: input.username,
    expiresAt: exp,
    lastSeenAt: now,
    revoked: false,
  });

  await persistSupabaseAdminSession({
    id: jti,
    userId: input.supabaseUserId,
    username: input.username,
    expiresAt: expiresAtIso,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  const tokenPayload = {
    jti,
    supabaseUserId: input.supabaseUserId,
    username: input.username,
    role: 'super_admin' as const,
    displayName: input.displayName,
    iat: now,
    exp,
  };
  const encoded = Buffer.from(JSON.stringify(tokenPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  return { token: `${encoded}.${sig}`, expiresAt: expiresAtIso, jti };
}

export function verifySignedSessionEnvelope(token: string): Omit<SessionPayload, 'userId' | 'email'> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      jti?: unknown;
      supabaseUserId?: unknown;
      username?: unknown;
      role?: unknown;
      displayName?: unknown;
      iat?: unknown;
      exp?: unknown;
    };
    if (
      !parsed ||
      typeof parsed.jti !== 'string' ||
      !parsed.jti.startsWith('sess_') ||
      !isValidUuid(parsed.supabaseUserId) ||
      typeof parsed.username !== 'string' ||
      parsed.role !== 'super_admin' ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    return {
      jti: parsed.jti,
      supabaseUserId: parsed.supabaseUserId,
      username: parsed.username,
      role: 'super_admin',
      displayName: typeof parsed.displayName === 'string' ? parsed.displayName : parsed.username,
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export async function revokeAdminSessionToken(token: string): Promise<{ jti?: string; supabaseUserId?: string }> {
  const envelope = verifySignedSessionEnvelope(token);
  if (!envelope) return {};
  const mem = activeSessions.get(envelope.jti);
  if (mem) {
    mem.revoked = true;
    activeSessions.delete(envelope.jti);
  }
  await revokeSupabaseAdminSession(envelope.jti);
  return { jti: envelope.jti, supabaseUserId: envelope.supabaseUserId };
}

export const ROLE_PERMISSIONS: Record<AdminRole, string[]> = {
  super_admin: ['*'],
  editor: [],
  team_manager: [],
  library_manager: [],
  recruitment_manager: [],
  requests_manager: [],
};

export function hasPermission(role: AdminRole, requiredScope: string): boolean {
  if (role !== 'super_admin') return false;
  const scopes = ROLE_PERMISSIONS[role] || [];
  if (scopes.includes('*')) return true;
  return scopes.includes(requiredScope);
}

export interface AuthenticatedRequest extends Request {
  adminSession?: SessionPayload;
}

export function requireAuth(requiredScope?: string) {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
      if (!token) {
        return res.status(401).json({ error: 'Authentication required.' });
      }

      const envelope = verifySignedSessionEnvelope(token);
      if (!envelope) {
        return res.status(401).json({ error: 'Invalid or expired session token.' });
      }

      const now = Date.now();
      const mem = activeSessions.get(envelope.jti);
      if (mem) {
        if (mem.revoked || mem.expiresAt <= now || now - mem.lastSeenAt > ADMIN_SESSION_IDLE_MS) {
          activeSessions.delete(envelope.jti);
          await revokeSupabaseAdminSession(envelope.jti);
          return res.status(401).json({ error: 'Session expired or signed out. Please sign in again.' });
        }
      }

      // Check Supabase session store (handles server restarts & explicit revocations)
      const dbSess = await checkAndTouchSupabaseAdminSession({
        sessionId: envelope.jti,
        userId: envelope.supabaseUserId,
        idleTimeoutMs: ADMIN_SESSION_IDLE_MS,
      });

      if (dbSess.checked && !dbSess.valid) {
        activeSessions.delete(envelope.jti);
        return res.status(401).json({ error: dbSess.reason || 'Session expired or revoked.' });
      }

      if (!dbSess.checked && !mem) {
        return res.status(401).json({ error: 'Session is not active or server restarted. Please sign in again.' });
      }

      // CRITICAL: Live per-request SUPER_ADMIN verification against Supabase DB
      const verified = await verifySupabaseSuperAdminByUserId(envelope.supabaseUserId);
      if (!verified.valid) {
        activeSessions.delete(envelope.jti);
        return res.status(verified.statusCode || 403).json({
          error: verified.error || 'Only the authorized SUPER_ADMIN account is permitted.',
        });
      }

      if (mem) {
        mem.lastSeenAt = now;
      }

      if (requiredScope && !hasPermission('super_admin', requiredScope)) {
        return res.status(403).json({ error: 'Insufficient permissions for this action.' });
      }

      req.adminSession = {
        jti: envelope.jti,
        supabaseUserId: verified.userId!,
        userId: verified.userId!,
        username: verified.username || envelope.username,
        email: verified.email || '',
        role: 'super_admin',
        displayName: verified.displayName || envelope.displayName,
        iat: envelope.iat,
        exp: envelope.exp,
      };
      next();
    } catch {
      return res.status(503).json({ error: 'Unable to verify administrator session.' });
    }
  };
}

export const ALL_TEAM_PERMISSIONS: TeamPermission[] = [
  'manage_requests',
  'manage_content',
  'manage_payments',
  'manage_accounts',
  'view_audit_logs',
];

export function sanitizeTeamPermissions(raw: unknown): TeamPermission[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<TeamPermission>(ALL_TEAM_PERMISSIONS);
  const out: TeamPermission[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && allowed.has(item as TeamPermission) && !out.includes(item as TeamPermission)) {
      out.push(item as TeamPermission);
    }
  }
  return out;
}

export interface StoredTeamAccount {
  id: string;
  memberId: string;
  username: string;
  email: string;
  permissions: TeamPermission[];
  passwordSalt: string;
  passwordHash: string;
  isActive: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface TeamSessionPayload {
  kind: 'team_member';
  jti: string;
  supabaseUserId: string;
  accountId: string;
  memberId: string;
  username: string;
  email: string;
  fullName: string;
  permissions: TeamPermission[];
  iat: number;
  exp: number;
}

interface ActiveTeamMemorySession {
  jti: string;
  supabaseUserId: string;
  memberId: string;
  username: string;
  expiresAt: number;
  lastSeenAt: number;
  revoked: boolean;
}

const activeTeamSessions = new Map<string, ActiveTeamMemorySession>();

function pruneExpiredTeamSessions(now: number): void {
  if (activeTeamSessions.size < 100) return;
  for (const [id, entry] of activeTeamSessions.entries()) {
    if (entry.revoked || entry.expiresAt <= now || now - entry.lastSeenAt > TEAM_SESSION_IDLE_MS) {
      activeTeamSessions.delete(id);
    }
  }
}

export function createTeamSession(input: {
  supabaseUserId: string;
  memberId: string;
  username: string;
  email: string;
  fullName: string;
}): { token: string; expiresAt: string; jti: string } {
  const now = Date.now();
  pruneExpiredTeamSessions(now);
  const jti = `team_sess_${crypto.randomBytes(24).toString('hex')}`;
  const exp = now + TEAM_SESSION_TTL_MS;
  const expiresAt = new Date(exp).toISOString();

  activeTeamSessions.set(jti, {
    jti,
    supabaseUserId: input.supabaseUserId,
    memberId: input.memberId,
    username: input.username,
    expiresAt: exp,
    lastSeenAt: now,
    revoked: false,
  });

  // Intentionally distinct prefix (`team_sess_`) and `kind: 'team_member'` so it can NEVER satisfy requireAuth().
  const payload = {
    kind: 'team_member' as const,
    jti,
    supabaseUserId: input.supabaseUserId,
    accountId: input.memberId,
    memberId: input.memberId,
    username: input.username,
    email: input.email,
    fullName: input.fullName,
    permissions: [] as TeamPermission[],
    iat: now,
    exp,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  return { token: `${encoded}.${sig}`, expiresAt, jti };
}

export function verifyTeamSessionToken(token: string): TeamSessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encoded)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<TeamSessionPayload>;
    if (
      !parsed ||
      parsed.kind !== 'team_member' ||
      typeof parsed.jti !== 'string' ||
      !parsed.jti.startsWith('team_sess_') ||
      !isValidUuid(parsed.supabaseUserId) ||
      typeof parsed.memberId !== 'string' ||
      typeof parsed.username !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now()
    ) {
      return null;
    }
    const mem = activeTeamSessions.get(parsed.jti);
    if (!mem || mem.revoked || mem.expiresAt <= Date.now()) {
      return null;
    }
    if (Date.now() - mem.lastSeenAt > TEAM_SESSION_IDLE_MS) {
      activeTeamSessions.delete(parsed.jti);
      return null;
    }
    mem.lastSeenAt = Date.now();
    return {
      kind: 'team_member',
      jti: parsed.jti,
      supabaseUserId: parsed.supabaseUserId,
      accountId: parsed.memberId,
      memberId: parsed.memberId,
      username: parsed.username,
      email: parsed.email,
      fullName: typeof parsed.fullName === 'string' ? parsed.fullName : parsed.username,
      permissions: [],
      iat: typeof parsed.iat === 'number' ? parsed.iat : Date.now(),
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function revokeTeamSessionToken(token: string): boolean {
  const payload = verifyTeamSessionToken(token);
  if (!payload) return false;
  const mem = activeTeamSessions.get(payload.jti);
  if (mem) {
    mem.revoked = true;
    activeTeamSessions.delete(payload.jti);
  }
  return true;
}

export interface AuthenticatedTeamRequest extends Request {
  teamSession?: TeamSessionPayload;
}

export type TeamLiveVerifier = (
  supabaseUserId: string
) => Promise<{ valid: boolean; status?: string; statusCode?: number; error?: string }>;

let registeredTeamVerifier: TeamLiveVerifier | null = null;

export function registerTeamLiveVerifier(verifier: TeamLiveVerifier): void {
  registeredTeamVerifier = verifier;
}

export function requireTeamAuth() {
  return async (req: AuthenticatedTeamRequest, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    if (!token) {
      return res.status(401).json({ error: 'Team authentication required.' });
    }
    const payload = verifyTeamSessionToken(token);
    if (!payload) {
      return res.status(401).json({ error: 'Invalid or expired team session.' });
    }
    if (registeredTeamVerifier) {
      const check = await registeredTeamVerifier(payload.supabaseUserId);
      if (!check.valid) {
        activeTeamSessions.delete(payload.jti);
        return res.status(check.statusCode || 403).json({
          error: check.error || 'Team member account is no longer active.',
        });
      }
    }
    req.teamSession = payload;
    next();
  };
}

export interface StoredClientAccount extends ClientAccountPublic {
  passwordSalt: string;
  passwordHash: string;
}

import express from 'express';
import { createAdminSession, createTeamSession } from './auth.ts';
import {
  approveQrSession,
  consumeQrExchange,
  createQrSessionRecord,
  markQrAuthenticating,
  markQrScanned,
  QR_SESSION_TTL_MS,
  refreshQrExpiry,
  rejectQrSession,
  verifyDesktopSecret,
  verifyScanToken,
  type QrAuthSessionRecord,
} from './qrAuthCore.ts';
import { getSupabaseAdminClient, getSupabaseConfigStatus } from './supabase.ts';
import { resolveAuthorizedIdentityBySupabaseAccessToken } from './teamAuthRoutes.ts';

// Primary fast memory registry (always active) + best-effort Supabase persistence when configured.
const qrStore = new Map<string, QrAuthSessionRecord>();

function pruneQrStore(nowMs: number): void {
  if (qrStore.size < 100) return;
  for (const [id, rec] of qrStore.entries()) {
    refreshQrExpiry(rec, nowMs);
    if (
      (rec.status === 'expired' || rec.status === 'consumed' || rec.status === 'rejected') &&
      nowMs - rec.expiresAtMs > 5 * 60 * 1000
    ) {
      qrStore.delete(id);
    }
  }
}

async function persistQrBestEffort(rec: QrAuthSessionRecord): Promise<void> {
  const cfg = getSupabaseConfigStatus();
  if (!cfg.hasUrl || !cfg.hasSecretKey) return;
  try {
    const admin = getSupabaseAdminClient();
    await admin.from('qr_auth_sessions').upsert({
      id: rec.id,
      nonce_hash: rec.nonceHash,
      desktop_secret_hash: rec.desktopSecretHash,
      scan_token_hash: rec.scanTokenHash,
      exchange_code_hash: rec.exchangeCodeHash,
      status: rec.status,
      approved_user_id: rec.approvedIdentity?.supabaseUserId || null,
      approved_role: rec.approvedIdentity?.role || null,
      approved_username: rec.approvedIdentity?.username || null,
      approved_display_name: rec.approvedIdentity?.displayName || null,
      approved_team_member_id: rec.approvedIdentity?.teamMemberId || null,
      approved_email: rec.approvedIdentity?.email || null,
      error_message: rec.errorMessage,
      expires_at: new Date(rec.expiresAtMs).toISOString(),
      consumed_at: rec.consumedAtMs ? new Date(rec.consumedAtMs).toISOString() : null,
    });
  } catch {
    // Graceful no-op when migration 014 is not yet applied
  }
}

function getBaseOrigin(req: express.Request): string {
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && /^https?:\/\//i.test(appUrl)) return appUrl.replace(/\/+$/, '');
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol || 'https';
  const host = req.get('host') || 'iraqabraz.com';
  return `${proto}://${host}`;
}

export function createQrAuthRouter(): express.Router {
  const router = express.Router();

  // 1. Desktop creates a new short-lived QR auth session (ZERO tokens in QR URL!)
  router.post('/api/auth/qr/create', async (req, res) => {
    const now = Date.now();
    pruneQrStore(now);
    const { record, desktopSecret, scanToken } = createQrSessionRecord(now);
    qrStore.set(record.id, record);
    await persistQrBestEffort(record);

    const origin = getBaseOrigin(req);
    const qrUrl = `${origin}/auth/qr?sid=${encodeURIComponent(record.id)}&t=${encodeURIComponent(scanToken)}`;

    return res.status(201).json({
      sessionId: record.id,
      desktopSecret,
      qrUrl,
      status: record.status,
      expiresAt: new Date(record.expiresAtMs).toISOString(),
      ttlSeconds: Math.round(QR_SESSION_TTL_MS / 1000),
    });
  });

  // 2. Desktop polls session state (protected by desktopSecret binding header!)
  router.get('/api/auth/qr/status', (req, res) => {
    const sid = typeof req.query.sid === 'string' ? req.query.sid.trim() : '';
    const secret =
      typeof req.headers['x-qr-secret'] === 'string'
        ? req.headers['x-qr-secret'].trim()
        : '';

    const rec = qrStore.get(sid);
    if (!rec) {
      return res.status(404).json({ status: 'expired', error: 'QR session not found.' });
    }
    if (!verifyDesktopSecret(rec, secret)) {
      return res.status(403).json({ error: 'Invalid desktop session binding.' });
    }

    const now = Date.now();
    refreshQrExpiry(rec, now);
    const remainingSeconds = Math.max(0, Math.ceil((rec.expiresAtMs - now) / 1000));

    return res.json({
      sessionId: rec.id,
      status: rec.status,
      remainingSeconds,
      exchangeReady: rec.status === 'approved',
      errorMessage: rec.errorMessage || undefined,
    });
  });

  // 3. Desktop cancels & revokes active QR session
  router.post('/api/auth/qr/cancel', async (req, res) => {
    const sid = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    const secret =
      typeof req.headers['x-qr-secret'] === 'string'
        ? req.headers['x-qr-secret'].trim()
        : typeof req.body?.desktopSecret === 'string'
        ? req.body.desktopSecret.trim()
        : '';

    const rec = qrStore.get(sid);
    if (!rec) return res.json({ ok: true });
    if (!verifyDesktopSecret(rec, secret)) {
      return res.status(403).json({ error: 'Invalid desktop session binding.' });
    }
    rejectQrSession(rec, 'Cancelled from desktop.');
    await persistQrBestEffort(rec);
    return res.json({ ok: true, status: rec.status });
  });

  // 4. Phone confirms QR was opened / scanned
  router.post('/api/auth/qr/scan', async (req, res) => {
    const sid = typeof req.body?.sid === 'string' ? req.body.sid.trim() : '';
    const scanToken = typeof req.body?.t === 'string' ? req.body.t.trim() : '';

    const rec = qrStore.get(sid);
    if (!rec) return res.status(404).json({ error: 'QR session not found or expired.' });
    if (!verifyScanToken(rec, scanToken)) {
      return res.status(403).json({ error: 'Invalid QR verification token.' });
    }

    const ok = markQrScanned(rec);
    await persistQrBestEffort(rec);
    return res.json({
      ok,
      status: rec.status,
      remainingSeconds: Math.max(0, Math.ceil((rec.expiresAtMs - Date.now()) / 1000)),
    });
  });

  // 5. Phone indicates Google sign-in has started
  router.post('/api/auth/qr/authenticating', async (req, res) => {
    const sid = typeof req.body?.sid === 'string' ? req.body.sid.trim() : '';
    const scanToken = typeof req.body?.t === 'string' ? req.body.t.trim() : '';

    const rec = qrStore.get(sid);
    if (!rec) return res.status(404).json({ error: 'QR session expired.' });
    if (!verifyScanToken(rec, scanToken)) {
      return res.status(403).json({ error: 'Invalid QR verification token.' });
    }

    const ok = markQrAuthenticating(rec);
    await persistQrBestEffort(rec);
    return res.json({ ok, status: rec.status });
  });

  // 6. Phone sends verified Supabase Google access token to approve QR session
  router.post('/api/auth/qr/approve', async (req, res) => {
    const sid = typeof req.body?.sid === 'string' ? req.body.sid.trim() : '';
    const scanToken = typeof req.body?.t === 'string' ? req.body.t.trim() : '';
    const accessToken = typeof req.body?.accessToken === 'string' ? req.body.accessToken.trim() : '';

    const rec = qrStore.get(sid);
    if (!rec) return res.status(404).json({ error: 'QR session not found or expired.' });
    if (!verifyScanToken(rec, scanToken)) {
      return res.status(403).json({ error: 'Invalid QR verification token.' });
    }
    if (!accessToken) {
      return res.status(400).json({ error: 'Verified Google access token is required.' });
    }

    const authCheck = await resolveAuthorizedIdentityBySupabaseAccessToken(accessToken);
    if (!authCheck.ok) {
      rec.status = authCheck.statusCode === 403 ? 'rejected' : 'error';
      rec.errorMessage = authCheck.error;
      await persistQrBestEffort(rec);
      return res.status(authCheck.statusCode).json({ error: authCheck.error });
    }

    const approved = approveQrSession(rec, authCheck.identity);
    if (!approved.ok) {
      return res.status(409).json({ error: approved.error });
    }
    await persistQrBestEffort(rec);

    return res.json({
      ok: true,
      status: 'approved',
      role: authCheck.identity.role,
      displayName: authCheck.identity.displayName,
    });
  });

  // 7. Phone rejects sign-in request
  router.post('/api/auth/qr/reject', async (req, res) => {
    const sid = typeof req.body?.sid === 'string' ? req.body.sid.trim() : '';
    const scanToken = typeof req.body?.t === 'string' ? req.body.t.trim() : '';

    const rec = qrStore.get(sid);
    if (!rec) return res.json({ ok: true });
    if (!verifyScanToken(rec, scanToken)) {
      return res.status(403).json({ error: 'Invalid QR verification token.' });
    }

    rejectQrSession(rec, 'Rejected from phone.');
    await persistQrBestEffort(rec);
    return res.json({ ok: true, status: 'rejected' });
  });

  // 8. Desktop exchanges approved QR session ONCE for its own fresh role-scoped session (never exposes phone token!)
  router.post('/api/auth/qr/exchange', async (req, res) => {
    const sid = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
    const desktopSecret =
      typeof req.headers['x-qr-secret'] === 'string'
        ? req.headers['x-qr-secret'].trim()
        : typeof req.body?.desktopSecret === 'string'
        ? req.body.desktopSecret.trim()
        : '';

    const rec = qrStore.get(sid);
    if (!rec) return res.status(404).json({ error: 'QR session not found.' });

    const swapped = consumeQrExchange(rec, desktopSecret);
    if (!swapped.ok) {
      return res.status(swapped.statusCode).json({ error: swapped.error });
    }
    await persistQrBestEffort(rec);

    const id = swapped.identity;
    if (id.role === 'super_admin') {
      const session = await createAdminSession({
        supabaseUserId: id.supabaseUserId,
        username: id.username,
        displayName: id.displayName,
        ipAddress: req.ip,
        userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '',
      });
      return res.json({
        role: 'super_admin',
        redirectTo: '/admin',
        token: session.token,
        expiresAt: session.expiresAt,
        user: {
          id: id.supabaseUserId,
          username: id.username,
          displayName: id.displayName,
          role: 'super_admin',
        },
      });
    }

    const teamSession = createTeamSession({
      supabaseUserId: id.supabaseUserId,
      memberId: id.teamMemberId || id.supabaseUserId,
      username: id.username,
      email: id.email,
      fullName: id.displayName,
    });
    return res.json({
      role: 'team_member',
      redirectTo: '/team/dashboard',
      token: teamSession.token,
      expiresAt: teamSession.expiresAt,
      user: {
        id: id.teamMemberId || id.supabaseUserId,
        authUserId: id.supabaseUserId,
        username: id.username,
        email: id.email,
        fullName: id.displayName,
        status: 'active',
        role: 'team_member',
      },
    });
  });

  return router;
}

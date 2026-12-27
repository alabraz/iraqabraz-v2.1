import crypto from 'crypto';

export type QrAuthStatus =
  | 'waiting'
  | 'scanned'
  | 'authenticating'
  | 'approved'
  | 'expired'
  | 'rejected'
  | 'error'
  | 'consumed';

export interface QrApprovedIdentity {
  role: 'super_admin' | 'team_member';
  supabaseUserId: string;
  username: string;
  displayName: string;
  email: string;
  teamMemberId?: string;
}

export interface QrAuthSessionRecord {
  id: string;
  nonceHash: string;
  desktopSecretHash: string;
  scanTokenHash: string;
  exchangeCodeHash: string | null;
  status: QrAuthStatus;
  approvedIdentity: QrApprovedIdentity | null;
  errorMessage: string | null;
  createdAtMs: number;
  expiresAtMs: number;
  consumedAtMs: number | null;
}

export const QR_SESSION_TTL_MS = 120 * 1000; // 120 seconds strictly short-lived TTL

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function safeCompareHex(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function createQrSessionRecord(nowMs = Date.now()): {
  record: QrAuthSessionRecord;
  desktopSecret: string;
  scanToken: string;
} {
  const id = `qr_${crypto.randomBytes(16).toString('hex')}`;
  const nonce = crypto.randomBytes(24).toString('base64url');
  const desktopSecret = crypto.randomBytes(24).toString('base64url');
  const scanToken = crypto.randomBytes(24).toString('base64url');

  const record: QrAuthSessionRecord = {
    id,
    nonceHash: sha256Hex(nonce),
    desktopSecretHash: sha256Hex(desktopSecret),
    scanTokenHash: sha256Hex(scanToken),
    exchangeCodeHash: null,
    status: 'waiting',
    approvedIdentity: null,
    errorMessage: null,
    createdAtMs: nowMs,
    expiresAtMs: nowMs + QR_SESSION_TTL_MS,
    consumedAtMs: null,
  };

  return { record, desktopSecret, scanToken };
}

export function refreshQrExpiry(record: QrAuthSessionRecord, nowMs = Date.now()): QrAuthSessionRecord {
  if (
    record.status !== 'consumed' &&
    record.status !== 'rejected' &&
    record.status !== 'expired' &&
    nowMs >= record.expiresAtMs
  ) {
    record.status = 'expired';
    record.exchangeCodeHash = null;
    record.approvedIdentity = null;
  }
  return record;
}

export function verifyDesktopSecret(record: QrAuthSessionRecord, secret: string): boolean {
  if (!secret || typeof secret !== 'string') return false;
  return safeCompareHex(record.desktopSecretHash, sha256Hex(secret.trim()));
}

export function verifyScanToken(record: QrAuthSessionRecord, scanToken: string): boolean {
  if (!scanToken || typeof scanToken !== 'string') return false;
  return safeCompareHex(record.scanTokenHash, sha256Hex(scanToken.trim()));
}

export function markQrScanned(record: QrAuthSessionRecord, nowMs = Date.now()): boolean {
  refreshQrExpiry(record, nowMs);
  if (record.status === 'waiting') {
    record.status = 'scanned';
    return true;
  }
  return record.status === 'scanned' || record.status === 'authenticating';
}

export function markQrAuthenticating(record: QrAuthSessionRecord, nowMs = Date.now()): boolean {
  refreshQrExpiry(record, nowMs);
  if (record.status === 'waiting' || record.status === 'scanned' || record.status === 'authenticating') {
    record.status = 'authenticating';
    return true;
  }
  return false;
}

export function approveQrSession(
  record: QrAuthSessionRecord,
  identity: QrApprovedIdentity,
  nowMs = Date.now()
): { ok: true; exchangeCode: string } | { ok: false; error: string } {
  refreshQrExpiry(record, nowMs);
  if (record.status === 'expired') return { ok: false, error: 'QR session has expired.' };
  if (record.status === 'rejected') return { ok: false, error: 'QR session was cancelled or rejected.' };
  if (record.status === 'consumed' || record.status === 'approved') {
    return { ok: false, error: 'QR session has already been finalized.' };
  }

  const exchangeCode = crypto.randomBytes(24).toString('base64url');
  record.status = 'approved';
  record.approvedIdentity = identity;
  record.exchangeCodeHash = sha256Hex(exchangeCode);
  record.errorMessage = null;
  return { ok: true, exchangeCode };
}

export function rejectQrSession(
  record: QrAuthSessionRecord,
  reason = 'Sign-in rejected or cancelled.',
  nowMs = Date.now()
): void {
  refreshQrExpiry(record, nowMs);
  if (record.status === 'consumed') return;
  record.status = 'rejected';
  record.exchangeCodeHash = null;
  record.approvedIdentity = null;
  record.errorMessage = reason;
}

export function consumeQrExchange(
  record: QrAuthSessionRecord,
  desktopSecret: string,
  nowMs = Date.now()
): { ok: true; identity: QrApprovedIdentity } | { ok: false; statusCode: number; error: string } {
  refreshQrExpiry(record, nowMs);

  if (!verifyDesktopSecret(record, desktopSecret)) {
    return { ok: false, statusCode: 403, error: 'Invalid desktop session binding.' };
  }
  if (record.status === 'consumed') {
    return { ok: false, statusCode: 410, error: 'QR exchange code has already been used.' };
  }
  if (record.status === 'expired') {
    return { ok: false, statusCode: 410, error: 'QR session expired.' };
  }
  if (record.status === 'rejected') {
    return { ok: false, statusCode: 403, error: 'QR session was rejected or cancelled.' };
  }
  if (record.status !== 'approved' || !record.approvedIdentity || !record.exchangeCodeHash) {
    return { ok: false, statusCode: 409, error: 'QR session is not yet approved.' };
  }

  // Atomic single-use invalidation to strictly prevent replay attacks
  const identity = record.approvedIdentity;
  record.status = 'consumed';
  record.consumedAtMs = nowMs;
  record.exchangeCodeHash = null;
  record.approvedIdentity = null;

  return { ok: true, identity };
}

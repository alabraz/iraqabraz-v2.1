import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  QR_SESSION_TTL_MS,
  approveQrSession,
  consumeQrExchange,
  createQrSessionRecord,
  markQrAuthenticating,
  markQrScanned,
  refreshQrExpiry,
  rejectQrSession,
  verifyDesktopSecret,
  verifyScanToken,
} from './qrAuthCore.ts';

const IDENTITY = {
  role: 'team_member' as const,
  supabaseUserId: 'usr-123',
  username: 'member1',
  displayName: 'Team Member',
  email: 'member1@iraqabraz.com',
  teamMemberId: 'tm-123',
};

describe('qrAuthCore', () => {
  it('enforces 120s short-lived TTL and hashes secrets only', () => {
    assert.equal(QR_SESSION_TTL_MS, 120_000);
    const now = 1_700_000_000_000;
    const { record, desktopSecret, scanToken } = createQrSessionRecord(now);

    assert.equal(record.status, 'waiting');
    assert.equal(record.expiresAtMs - record.createdAtMs, 120_000);
    assert.notEqual(record.desktopSecretHash, desktopSecret);
    assert.notEqual(record.scanTokenHash, scanToken);
    assert.equal(verifyDesktopSecret(record, desktopSecret), true);
    assert.equal(verifyDesktopSecret(record, 'wrong-secret'), false);
    assert.equal(verifyScanToken(record, scanToken), true);
    assert.equal(verifyScanToken(record, 'wrong-scan'), false);
  });

  it('transitions scanned -> authenticating -> approved -> single-use consumed and blocks replay', () => {
    const now = 1_700_000_000_000;
    const { record, desktopSecret } = createQrSessionRecord(now);

    assert.equal(markQrScanned(record, now + 5_000), true);
    assert.equal(record.status, 'scanned');

    assert.equal(markQrAuthenticating(record, now + 10_000), true);
    assert.equal(record.status, 'authenticating');

    // Premature exchange fails with 409
    const early = consumeQrExchange(record, desktopSecret, now + 11_000);
    assert.equal(early.ok, false);
    if (!early.ok) assert.equal(early.statusCode, 409);

    const approval = approveQrSession(record, IDENTITY, now + 15_000);
    assert.equal(approval.ok, true);
    assert.equal(record.status, 'approved');

    // Wrong desktopSecret rejected with 403 and does NOT consume session
    const badSecret = consumeQrExchange(record, 'attacker-secret', now + 16_000);
    assert.equal(badSecret.ok, false);
    if (!badSecret.ok) assert.equal(badSecret.statusCode, 403);
    assert.equal(record.status, 'approved');

    // Valid exchange succeeds once
    const okExchange = consumeQrExchange(record, desktopSecret, now + 17_000);
    assert.equal(okExchange.ok, true);
    if (okExchange.ok) assert.deepEqual(okExchange.identity, IDENTITY);
    assert.equal(record.status, 'consumed');
    assert.equal(record.exchangeCodeHash, null);
    assert.equal(record.approvedIdentity, null);

    // Replay blocked with 410
    const replay = consumeQrExchange(record, desktopSecret, now + 18_000);
    assert.equal(replay.ok, false);
    if (!replay.ok) assert.equal(replay.statusCode, 410);
  });

  it('expires after TTL and clears approved identity', () => {
    const now = 1_700_000_000_000;
    const { record, desktopSecret } = createQrSessionRecord(now);
    approveQrSession(record, IDENTITY, now + 5_000);

    refreshQrExpiry(record, now + QR_SESSION_TTL_MS);
    assert.equal(record.status, 'expired');
    assert.equal(record.approvedIdentity, null);
    assert.equal(record.exchangeCodeHash, null);

    const res = consumeQrExchange(record, desktopSecret, now + QR_SESSION_TTL_MS + 1_000);
    assert.equal(res.ok, false);
    if (!res.ok) assert.equal(res.statusCode, 410);
  });

  it('blocks approval and exchange after rejection/cancellation', () => {
    const now = 1_700_000_000_000;
    const { record, desktopSecret } = createQrSessionRecord(now);
    rejectQrSession(record, 'Cancelled by desktop', now + 2_000);

    assert.equal(record.status, 'rejected');
    const approval = approveQrSession(record, IDENTITY, now + 3_000);
    assert.equal(approval.ok, false);

    const ex = consumeQrExchange(record, desktopSecret, now + 4_000);
    assert.equal(ex.ok, false);
    if (!ex.ok) assert.equal(ex.statusCode, 403);
  });
});

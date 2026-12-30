import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { RemaxDatabase } from './db.ts';
import {
  DEFAULT_OWNER_GITHUB_ID,
  OFFICIAL_OWNER_GITHUB_LOGIN,
  consumeOAuthState,
  createOAuthState,
  isAuthorizedOwnerByGithubId,
  parseCookies,
} from './oauthHelpers.ts';
import { resolveAllowedImageQuality, validateImageSize } from './openai.ts';
import { DEFAULT_PLANS, getEffectivePlanId } from './plans.ts';

test('OWNER verification trusts only immutable numeric GitHub ID, never username alone', () => {
  assert.equal(OFFICIAL_OWNER_GITHUB_LOGIN, 'therealmx7official-png');
  assert.equal(DEFAULT_OWNER_GITHUB_ID, 374715547);
  assert.equal(isAuthorizedOwnerByGithubId(374715547), true);
  assert.equal(isAuthorizedOwnerByGithubId(999999), false);
  assert.equal(isAuthorizedOwnerByGithubId('374715547'), false);
  assert.equal(isAuthorizedOwnerByGithubId(null), false);
});

test('SQLite database seeds 6 tiers, locks OWNER privileges, and enforces audit logs', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'remaxai-test-'));
  const db = new RemaxDatabase({
    dbPath: ':memory:',
    imageDir: path.join(tmpDir, 'images'),
  });

  try {
    const plans = db.listPlans();
    assert.equal(plans.length, 6);
    assert.deepEqual(
      plans.map((p) => p.id),
      ['FREE', 'TURBOPRO', 'TURBOPRO_S06', 'TURBOPRO_S07', 'TURBOMAX', 'TURBO_ULTRA']
    );

    // Spoofed username with different GitHub ID MUST NOT become OWNER
    const imposter = db.upsertGithubUser({
      githubId: 1234567,
      githubLogin: 'therealmx7official-png',
      displayName: 'Imposter',
      avatarUrl: null,
    });
    assert.equal(imposter.isOwner, false);
    assert.equal(imposter.effectiveBadge, 'FREE');
    assert.equal(imposter.planId, 'FREE');

    // Real immutable GitHub ID MUST become OWNER with TURBO_ULTRA unlocked
    const owner = db.upsertGithubUser({
      githubId: 374715547,
      githubLogin: 'therealmx7official-png',
      displayName: 'REMAXai Owner',
      avatarUrl: null,
    });
    assert.equal(owner.isOwner, true);
    assert.equal(owner.effectiveBadge, 'OWNER');
    assert.equal(owner.planId, 'TURBO_ULTRA');

    // OWNER can grant a subscription to another user and audit log is recorded
    const granted = db.grantOrRevokeSubscription({
      actor: owner,
      targetUserId: imposter.id,
      planId: 'TURBOPRO_S07',
      status: 'active',
      durationDays: 30,
    });
    assert.equal(granted?.planId, 'TURBOPRO_S07');
    assert.equal(granted?.effectiveBadge, 'TURBOPRO_S07');

    // OWNER cannot be revoked/downgraded
    assert.throws(() =>
      db.grantOrRevokeSubscription({
        actor: owner,
        targetUserId: owner.id,
        planId: 'FREE',
        status: 'revoked',
      })
    );

    // Sessions store SHA-256 hash and expire/delete cleanly
    const rawToken = db.createSession(owner.id);
    assert.equal(db.getUserBySessionToken(rawToken)?.id, owner.id);
    db.deleteSession(rawToken);
    assert.equal(db.getUserBySessionToken(rawToken), null);

    // Confined image storage blocks path traversal IDs
    assert.equal(db.getImageFileForServing('../../etc/passwd', owner), null);

    // Admin overview aggregates metrics cleanly
    const overview = db.getAdminOverview({
      openaiConfigured: false,
      geminiConfigured: true,
      githubOAuthConfigured: false,
      databaseEngine: 'SQLite (test)',
      uptimeSec: 1,
      nodeVersion: process.version,
    });
    assert.equal(overview.totals.totalUsers, 2);
    assert.ok(overview.auditLogs.length >= 1);
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Subscription expiry automatically downgrades non-OWNER badge to FREE', () => {
  const expired = getEffectivePlanId({
    isOwner: false,
    storedPlanId: 'TURBOMAX',
    status: 'active',
    expiresAt: Date.now() - 1000,
  });
  assert.equal(expired.effectivePlanId, 'FREE');
  assert.equal(expired.effectiveBadge, 'FREE');
  assert.equal(expired.effectiveStatus, 'expired');

  const ownerLifetime = getEffectivePlanId({
    isOwner: true,
    storedPlanId: 'FREE',
    status: 'expired',
    expiresAt: 1,
  });
  assert.equal(ownerLifetime.effectivePlanId, 'TURBO_ULTRA');
  assert.equal(ownerLifetime.effectiveBadge, 'OWNER');
  assert.equal(ownerLifetime.effectiveStatus, 'active');
});

test('Plan-gated image quality & sizes respect tier boundaries', () => {
  const freePlan = DEFAULT_PLANS.find((p) => p.id === 'FREE')!;
  const ultraPlan = DEFAULT_PLANS.find((p) => p.id === 'TURBO_ULTRA')!;

  assert.equal(resolveAllowedImageQuality('high', freePlan), 'low');
  assert.equal(validateImageSize('1536x1024', freePlan.allowedImageSizes), '1024x1024');
  assert.equal(resolveAllowedImageQuality('high', ultraPlan), 'high');
  assert.equal(validateImageSize('1536x1024', ultraPlan.allowedImageSizes), '1536x1024');
});

test('OAuth CSRF state is single-use and bound to browser nonce cookie', () => {
  const { state, nonce } = createOAuthState();
  assert.equal(consumeOAuthState(state, 'wrong-nonce'), false);
  // Consumed on first attempt (single-use)
  assert.equal(consumeOAuthState(state, nonce), false);

  const pair = createOAuthState();
  assert.equal(consumeOAuthState(pair.state, pair.nonce), true);
  assert.equal(consumeOAuthState(pair.state, pair.nonce), false);

  const cookies = parseCookies('a=1; remax_session=abc%20def; empty=');
  assert.equal(cookies['a'], '1');
  assert.equal(cookies['remax_session'], 'abc def');
});

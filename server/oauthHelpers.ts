import crypto from 'node:crypto';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;

interface PendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __remaxOAuthPendingStates?: Map<string, PendingStateEntry>;
};

const pendingStates = (globalStore.__remaxOAuthPendingStates ??= new Map());

export const STATE_COOKIE_NAME = 'remax_oauth_nonce';
export const SESSION_COOKIE_NAME = 'remax_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Immutable GitHub numeric user ID for "therealmx7official-png"
// Verified directly via https://api.github.com/users/therealmx7official-png
export const OFFICIAL_OWNER_GITHUB_LOGIN = 'therealmx7official-png';
export const DEFAULT_OWNER_GITHUB_ID = 374715547;

export function getAuthorizedOwnerGithubId(): number {
  const raw = process.env['OWNER_GITHUB_ID']?.trim();
  if (raw && /^\d+$/.test(raw)) {
    return Number(raw);
  }
  return DEFAULT_OWNER_GITHUB_ID;
}

/**
 * Verifies official OWNER authority strictly using the immutable numeric
 * GitHub account ID returned by GitHub's API during server-side OAuth exchange.
 * Never trusts a client-submitted username or ID.
 */
export function isAuthorizedOwnerByGithubId(githubId: unknown): boolean {
  if (typeof githubId !== 'number' || !Number.isSafeInteger(githubId) || githubId <= 0) {
    return false;
  }
  return githubId === getAuthorizedOwnerGithubId();
}

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  try {
    return originHeader === getExpectedOrigin();
  } catch {
    return false;
  }
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

export function createOAuthState(): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): boolean {
  if (!incomingState || !cookieNonce) return false;
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

export function isGitHubOAuthConfigured(): boolean {
  const id = process.env['GITHUB_CLIENT_ID']?.trim();
  const secret = process.env['GITHUB_CLIENT_SECRET']?.trim();
  return Boolean(id && secret);
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'REMAXai verification complete. This window will close automatically.'
    : 'Authentication could not be completed. You can close this window and retry.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>REMAXai Sign-In</title></head>
  <body style="background:#090B0A;color:#F5F7F4;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;text-align:center;padding:24px;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}

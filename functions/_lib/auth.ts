import type { AuthUserRow, Env } from './types';

export const SESSION_COOKIE_NAME = 'brainary_session';
export const PENDING_2FA_COOKIE_NAME = 'brainary_2fa_pending';

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
const PENDING_2FA_TTL_SECONDS = 60 * 10; // 10 minutes
const PBKDF2_ITERATIONS = 100_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  const hashBytes = new Uint8Array(derived);
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(hashBytes)}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 10_000 || iterations > 200_000) return false;

  const salt = base64ToBytes(parts[2]);
  const expected = base64ToBytes(parts[3]);

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    expected.length * 8
  );
  return timingSafeEqual(new Uint8Array(derived), expected);
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return bytesToBase64Url(new Uint8Array(digest));
}

export const hashSessionToken = hashToken;

export function generateRandomToken(byteLength = 32): string {
  return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(byteLength)));
}

export function generateSessionToken(): string {
  return generateRandomToken(32);
}

export function parseCookie(request: Request, name: string): string | null {
  const cookieHeader = request.headers.get('Cookie');
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eq = pair.indexOf('=');
    if (eq === -1) continue;
    const key = pair.slice(0, eq).trim();
    if (key === name) {
      return decodeURIComponent(pair.slice(eq + 1).trim());
    }
  }
  return null;
}

function buildCookie(request: Request, name: string, value: string, maxAge: number): string {
  const isHttps = new URL(request.url).protocol === 'https:';
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function buildSessionCookie(request: Request, token: string): string {
  return buildCookie(request, SESSION_COOKIE_NAME, token, SESSION_TTL_SECONDS);
}

export function buildClearSessionCookie(request: Request): string {
  return buildCookie(request, SESSION_COOKIE_NAME, '', 0);
}

export function buildPending2FACookie(request: Request, token: string): string {
  return buildCookie(request, PENDING_2FA_COOKIE_NAME, token, PENDING_2FA_TTL_SECONDS);
}

export function buildClearPending2FACookie(request: Request): string {
  return buildCookie(request, PENDING_2FA_COOKIE_NAME, '', 0);
}

export async function createSession(env: Env, userId: string): Promise<string> {
  const rawToken = generateSessionToken();
  const tokenHash = await hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();

  await env.DB.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(tokenHash, userId, expiresAt)
    .run();

  return rawToken;
}

export async function deleteSessionFromRequest(request: Request, env: Env): Promise<void> {
  const rawToken = parseCookie(request, SESSION_COOKIE_NAME);
  if (!rawToken) return;
  const tokenHash = await hashToken(rawToken);
  await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(tokenHash).run();
}

export async function createPending2FAChallenge(env: Env, userId: string): Promise<string> {
  const rawToken = generateRandomToken(32);
  const tokenHash = await hashToken(rawToken);
  const expiresAt = new Date(Date.now() + PENDING_2FA_TTL_SECONDS * 1000).toISOString();

  await env.DB.prepare(
    'INSERT INTO pending_2fa_challenges (id, user_id, expires_at) VALUES (?, ?, ?)'
  )
    .bind(tokenHash, userId, expiresAt)
    .run();

  return rawToken;
}

export async function getPending2FAUser(
  request: Request,
  env: Env
): Promise<{
  challengeId: string;
  id: string;
  email: string;
  name: string;
  role: string;
  totp_secret: string | null;
  totp_enabled: number;
} | null> {
  const rawToken = parseCookie(request, PENDING_2FA_COOKIE_NAME);
  if (!rawToken) return null;

  const tokenHash = await hashToken(rawToken);
  const row = await env.DB.prepare(
    `SELECT c.id AS challengeId, c.expires_at, u.id, u.email, u.name, u.role, u.totp_secret, u.totp_enabled
     FROM pending_2fa_challenges c
     INNER JOIN users u ON u.id = c.user_id
     WHERE c.id = ?
     LIMIT 1`
  )
    .bind(tokenHash)
    .first<{
      challengeId: string;
      expires_at: string;
      id: string;
      email: string;
      name: string;
      role: string;
      totp_secret: string | null;
      totp_enabled: number;
    }>();

  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    await env.DB.prepare('DELETE FROM pending_2fa_challenges WHERE id = ?').bind(tokenHash).run();
    return null;
  }
  return row;
}

export async function deletePending2FAChallenge(env: Env, challengeId: string): Promise<void> {
  await env.DB.prepare('DELETE FROM pending_2fa_challenges WHERE id = ?').bind(challengeId).run();
}

export async function getAuthenticatedUser(
  request: Request,
  env: Env
): Promise<AuthUserRow | null> {
  const rawToken = parseCookie(request, SESSION_COOKIE_NAME);
  if (!rawToken) return null;

  const tokenHash = await hashToken(rawToken);
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.role,
            COALESCE(u.totp_enabled, 0) AS totp_enabled,
            u.stripe_customer_id, u.stripe_subscription_id,
            u.plan_name, u.billing_interval,
            COALESCE(u.subscription_status, 'none') AS subscription_status,
            u.current_period_end,
            u.created_at, s.expires_at
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.id = ?
     LIMIT 1`
  )
    .bind(tokenHash)
    .first<AuthUserRow & { expires_at: string }>();

  if (!row) return null;

  if (Date.parse(row.expires_at) <= Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(tokenHash).run();
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    totp_enabled: row.totp_enabled,
    stripe_customer_id: row.stripe_customer_id || null,
    stripe_subscription_id: row.stripe_subscription_id || null,
    plan_name: row.plan_name || null,
    billing_interval: row.billing_interval || null,
    subscription_status: row.subscription_status || 'none',
    current_period_end: row.current_period_end || null,
    created_at: row.created_at,
  };
}

import {
  buildClearPending2FACookie,
  buildClearSessionCookie,
  buildPending2FACookie,
  buildSessionCookie,
  createPending2FAChallenge,
  createSession,
  deleteSessionFromRequest,
  getAuthenticatedUser,
  getPending2FAUser,
  hashPassword,
  verifyPassword,
} from '../auth';
import { errorResponse, jsonResponse, readJsonBody } from '../http';
import { isSubscriptionActive } from '../stripe';
import type { Env } from '../types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function handleAuthRoutes(
  request: Request,
  env: Env,
  segments: string[]
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  // POST /api/auth/register
  if (segments[0] === 'auth' && segments[1] === 'register' && segments.length === 2 && method === 'POST') {
    const body = await readJsonBody<{ email?: string; password?: string; name?: string }>(request);
    const email = (body?.email || '').trim().toLowerCase();
    const password = body?.password || '';
    const name = (body?.name || '').trim() || email.split('@')[0] || 'User';

    if (!EMAIL_RE.test(email)) {
      return errorResponse('Please enter a valid email address.', 400);
    }
    if (password.length < 8) {
      return errorResponse('Password must be at least 8 characters long.', 400);
    }

    const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ? LIMIT 1')
      .bind(email)
      .first<{ id: string }>();
    if (existing) {
      return errorResponse('An account with this email already exists.', 409);
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);

    await env.DB.prepare(
      'INSERT INTO users (id, email, name, password_hash, role, totp_enabled) VALUES (?, ?, ?, ?, ?, 0)'
    )
      .bind(userId, email, name, passwordHash, 'user')
      .run();

    const token = await createSession(env, userId);

    return jsonResponse(
      {
        success: true,
        user: { id: userId, email, name, role: 'user', totpEnabled: false },
      },
      201,
      { 'Set-Cookie': buildSessionCookie(request, token) }
    );
  }

  // POST /api/auth/login
  if (segments[0] === 'auth' && segments[1] === 'login' && segments.length === 2 && method === 'POST') {
    const body = await readJsonBody<{ email?: string; password?: string }>(request);
    const email = (body?.email || '').trim().toLowerCase();
    const password = body?.password || '';

    if (!email || !password) {
      return errorResponse('Email and password are required.', 400);
    }

    const user = await env.DB.prepare(
      'SELECT id, email, name, password_hash, role, COALESCE(totp_enabled, 0) AS totp_enabled FROM users WHERE email = ? LIMIT 1'
    )
      .bind(email)
      .first<{
        id: string;
        email: string;
        name: string;
        password_hash: string;
        role: string;
        totp_enabled: number;
      }>();

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return errorResponse('Invalid email or password.', 401);
    }

    // If 2FA is enabled, require TOTP verification before issuing full session cookie
    if (user.totp_enabled === 1) {
      const challengeToken = await createPending2FAChallenge(env, user.id);
      return jsonResponse(
        {
          success: true,
          requires2FA: true,
          message: 'Two-factor authentication code required.',
        },
        200,
        { 'Set-Cookie': buildPending2FACookie(request, challengeToken) }
      );
    }

    const token = await createSession(env, user.id);

    return jsonResponse(
      {
        success: true,
        requires2FA: false,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          totpEnabled: false,
        },
      },
      200,
      { 'Set-Cookie': buildSessionCookie(request, token) }
    );
  }

  // GET /api/auth/session
  if (segments[0] === 'auth' && segments[1] === 'session' && segments.length === 2 && method === 'GET') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) {
      const pending = await getPending2FAUser(request, env);
      return jsonResponse({
        success: false,
        user: null,
        pending2FA: Boolean(pending),
      });
    }
    const isActive = isSubscriptionActive(user.subscription_status, user.current_period_end);
    return jsonResponse({
      success: true,
      pending2FA: false,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        totpEnabled: Boolean(user.totp_enabled),
        subscription: {
          status: user.subscription_status || 'none',
          planName: user.plan_name,
          billingInterval: user.billing_interval,
          currentPeriodEnd: user.current_period_end,
          hasCustomer: Boolean(user.stripe_customer_id),
          isActive,
        },
      },
    });
  }

  // POST /api/auth/logout
  if (segments[0] === 'auth' && segments[1] === 'logout' && segments.length === 2 && method === 'POST') {
    await deleteSessionFromRequest(request, env);
    const headers = new Headers({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    headers.append('Set-Cookie', buildClearSessionCookie(request));
    headers.append('Set-Cookie', buildClearPending2FACookie(request));
    return new Response(JSON.stringify({ success: true }), { status: 200, headers });
  }

  // GET /api/agent/subscriptions/check/:userId/canvas (Real D1 Stripe subscription check)
  if (
    segments[0] === 'agent' &&
    segments[1] === 'subscriptions' &&
    segments[2] === 'check' &&
    segments.length >= 4 &&
    method === 'GET'
  ) {
    const user = await getAuthenticatedUser(request, env);
    const requestedUserId = segments[3];
    if (!user || user.id !== requestedUserId) {
      return jsonResponse({
        success: false,
        hasActiveSubscription: false,
        subscription: null,
      });
    }

    const active = isSubscriptionActive(user.subscription_status, user.current_period_end);
    if (!active) {
      return jsonResponse({
        success: true,
        hasActiveSubscription: false,
        subscription: null,
        status: user.subscription_status || 'none',
      });
    }

    const daysRemaining = user.current_period_end
      ? Math.max(0, Math.ceil((Date.parse(user.current_period_end) - Date.now()) / 86_400_000))
      : 0;

    return jsonResponse({
      success: true,
      hasActiveSubscription: true,
      subscription: {
        plan: user.plan_name || user.billing_interval || 'pro',
        interval: user.billing_interval,
        status: user.subscription_status,
        expiryDate: user.current_period_end,
        daysRemaining,
      },
    });
  }

  return null;
}

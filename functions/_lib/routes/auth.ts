import {
  buildClearSessionCookie,
  buildSessionCookie,
  createSession,
  deleteSessionFromRequest,
  getAuthenticatedUser,
  hashPassword,
  verifyPassword,
} from '../auth';
import { errorResponse, jsonResponse, readJsonBody } from '../http';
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
      'INSERT INTO users (id, email, name, password_hash, role) VALUES (?, ?, ?, ?, ?)'
    )
      .bind(userId, email, name, passwordHash, 'user')
      .run();

    const token = await createSession(env, userId);

    return jsonResponse(
      {
        success: true,
        user: { id: userId, email, name, role: 'user' },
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
      'SELECT id, email, name, password_hash, role FROM users WHERE email = ? LIMIT 1'
    )
      .bind(email)
      .first<{
        id: string;
        email: string;
        name: string;
        password_hash: string;
        role: string;
      }>();

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return errorResponse('Invalid email or password.', 401);
    }

    const token = await createSession(env, user.id);

    return jsonResponse(
      {
        success: true,
        user: { id: user.id, email: user.email, name: user.name, role: user.role },
      },
      200,
      { 'Set-Cookie': buildSessionCookie(request, token) }
    );
  }

  // GET /api/auth/session
  if (segments[0] === 'auth' && segments[1] === 'session' && segments.length === 2 && method === 'GET') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) {
      return jsonResponse({ success: false, user: null }, 200);
    }
    return jsonResponse({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    });
  }

  // POST /api/auth/logout
  if (segments[0] === 'auth' && segments[1] === 'logout' && segments.length === 2 && method === 'POST') {
    await deleteSessionFromRequest(request, env);
    return jsonResponse(
      { success: true },
      200,
      { 'Set-Cookie': buildClearSessionCookie(request) }
    );
  }

  // GET /api/agent/subscriptions/check/:userId/canvas (Pre-Stripe stub for authenticated users)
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
    return jsonResponse({
      success: true,
      hasActiveSubscription: true,
      subscription: {
        plan: 'early-access',
        expiryDate: null,
        daysRemaining: 365,
      },
    });
  }

  return null;
}

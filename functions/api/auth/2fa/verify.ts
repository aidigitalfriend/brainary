import {
  buildClearPending2FACookie,
  buildSessionCookie,
  createSession,
  deletePending2FAChallenge,
  getPending2FAUser,
} from '../../../_lib/auth';
import { errorResponse, readJsonBody } from '../../../_lib/http';
import { verifyTotpCode } from '../../../_lib/totp';
import type { PagesContext } from '../../../_lib/types';

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;

  try {
    const pending = await getPending2FAUser(request, env);
    if (!pending) {
      return errorResponse('Your 2FA session expired. Please sign in again.', 401);
    }

    const body = await readJsonBody<{ code?: string }>(request);
    const code = (body?.code || '').trim();
    if (!/^\d{6}$/.test(code)) {
      return errorResponse('Please enter a valid 6-digit authenticator code.', 400);
    }

    if (!pending.totp_secret || pending.totp_enabled !== 1) {
      return errorResponse('Two-factor authentication is not enabled on this account.', 400);
    }

    const isValid = await verifyTotpCode(pending.totp_secret, code, 1);
    if (!isValid) {
      return errorResponse('Invalid 6-digit code. Please check your authenticator app.', 401);
    }

    await deletePending2FAChallenge(env, pending.challengeId);
    const sessionToken = await createSession(env, pending.id);

    const headers = new Headers({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    headers.append('Set-Cookie', buildClearPending2FACookie(request));
    headers.append('Set-Cookie', buildSessionCookie(request, sessionToken));

    return new Response(
      JSON.stringify({
        success: true,
        user: {
          id: pending.id,
          email: pending.email,
          name: pending.name,
          role: pending.role,
          totpEnabled: true,
        },
      }),
      { status: 200, headers }
    );
  } catch (err: any) {
    console.error('[2fa/verify] Error:', err);
    return errorResponse('Failed to verify 2FA code.', 500);
  }
};

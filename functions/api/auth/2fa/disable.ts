import { getAuthenticatedUser, verifyPassword } from '../../../_lib/auth';
import { errorResponse, jsonResponse, readJsonBody } from '../../../_lib/http';
import { verifyTotpCode } from '../../../_lib/totp';
import type { PagesContext } from '../../../_lib/types';

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;

  try {
    const user = await getAuthenticatedUser(request, env);
    if (!user) {
      return errorResponse('Authentication required.', 401);
    }

    const body = await readJsonBody<{ code?: string; password?: string }>(request);
    const code = (body?.code || '').trim();
    const password = body?.password || '';

    if (!code && !password) {
      return errorResponse('Please confirm your password or 6-digit authenticator code.', 400);
    }

    const row = await env.DB.prepare(
      'SELECT password_hash, totp_secret, totp_enabled FROM users WHERE id = ? LIMIT 1'
    )
      .bind(user.id)
      .first<{
        password_hash: string;
        totp_secret: string | null;
        totp_enabled: number;
      }>();

    if (!row) {
      return errorResponse('Account not found.', 404);
    }

    let verified = false;
    if (code && row.totp_secret) {
      verified = await verifyTotpCode(row.totp_secret, code, 1);
    }
    if (!verified && password) {
      verified = await verifyPassword(password, row.password_hash);
    }

    if (!verified) {
      return errorResponse('Invalid authenticator code or password.', 401);
    }

    await env.DB.prepare('UPDATE users SET totp_enabled = 0, totp_secret = NULL WHERE id = ?')
      .bind(user.id)
      .run();

    return jsonResponse({
      success: true,
      totpEnabled: false,
      message: 'Two-factor authentication has been disabled.',
    });
  } catch (err: any) {
    console.error('[2fa/disable] Error:', err);
    return errorResponse('Failed to disable 2FA.', 500);
  }
};

import { getAuthenticatedUser } from '../../../_lib/auth';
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

    const body = await readJsonBody<{ code?: string }>(request);
    const code = (body?.code || '').trim();
    if (!/^\d{6}$/.test(code)) {
      return errorResponse('Please enter a valid 6-digit authenticator code.', 400);
    }

    const row = await env.DB.prepare('SELECT totp_secret FROM users WHERE id = ? LIMIT 1')
      .bind(user.id)
      .first<{ totp_secret: string | null }>();

    if (!row?.totp_secret) {
      return errorResponse('2FA setup has not been started. Please generate a new QR code first.', 400);
    }

    const isValid = await verifyTotpCode(row.totp_secret, code, 1);
    if (!isValid) {
      return errorResponse('Invalid authenticator code. Please try again.', 400);
    }

    await env.DB.prepare('UPDATE users SET totp_enabled = 1 WHERE id = ?').bind(user.id).run();

    return jsonResponse({
      success: true,
      totpEnabled: true,
      message: 'Two-factor authentication is now enabled.',
    });
  } catch (err: any) {
    console.error('[2fa/enable] Error:', err);
    return errorResponse('Failed to enable 2FA.', 500);
  }
};

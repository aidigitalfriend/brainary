import { getAuthenticatedUser } from '../../../_lib/auth';
import { errorResponse, jsonResponse } from '../../../_lib/http';
import { buildOtpAuthUri, generateTotpSecret } from '../../../_lib/totp';
import type { PagesContext } from '../../../_lib/types';

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;

  try {
    const user = await getAuthenticatedUser(request, env);
    if (!user) {
      return errorResponse('Authentication required.', 401);
    }

    const secret = generateTotpSecret();
    const otpauthUrl = buildOtpAuthUri(user.email, secret, 'Brainary');

    // Save pending secret; totp_enabled stays 0 until verified via /api/auth/2fa/enable
    await env.DB.prepare('UPDATE users SET totp_secret = ? WHERE id = ?')
      .bind(secret, user.id)
      .run();

    return jsonResponse({
      success: true,
      secret,
      otpauthUrl,
    });
  } catch (err: any) {
    console.error('[2fa/setup] Error:', err);
    return errorResponse('Failed to initialize 2FA setup.', 500);
  }
};

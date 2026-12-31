import { hashPassword, hashToken } from '../../_lib/auth';
import { errorResponse, jsonResponse, readJsonBody } from '../../_lib/http';
import type { PagesContext } from '../../_lib/types';

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;

  try {
    const body = await readJsonBody<{ token?: string; password?: string }>(request);
    const rawToken = (body?.token || '').trim();
    const password = body?.password || '';

    if (!rawToken) {
      return errorResponse('Reset token is missing or invalid.', 400);
    }
    if (password.length < 8) {
      return errorResponse('New password must be at least 8 characters long.', 400);
    }

    const tokenHash = await hashToken(rawToken);
    const record = await env.DB.prepare(
      `SELECT token_hash, user_id, expires_at, used_at
       FROM password_reset_tokens
       WHERE token_hash = ?
       LIMIT 1`
    )
      .bind(tokenHash)
      .first<{
        token_hash: string;
        user_id: string;
        expires_at: string;
        used_at: string | null;
      }>();

    if (!record || record.used_at || Date.parse(record.expires_at) <= Date.now()) {
      return errorResponse('This password reset link is invalid or has expired.', 400);
    }

    const newHash = await hashPassword(password);

    await env.DB.batch([
      env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(
        newHash,
        record.user_id
      ),
      env.DB.prepare(
        `UPDATE password_reset_tokens SET used_at = datetime('now') WHERE token_hash = ?`
      ).bind(tokenHash),
      // Invalidate existing sessions after password change
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(record.user_id),
    ]);

    return jsonResponse({
      success: true,
      message: 'Your password has been updated. You can now sign in with your new password.',
    });
  } catch (err: any) {
    console.error('[reset-password] Error:', err);
    return errorResponse('Unable to reset password.', 500);
  }
};

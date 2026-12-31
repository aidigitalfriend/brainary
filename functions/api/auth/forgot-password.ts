import { generateRandomToken, hashToken } from '../../_lib/auth';
import { errorResponse, jsonResponse, readJsonBody } from '../../_lib/http';
import type { PagesContext } from '../../_lib/types';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;

  try {
    const body = await readJsonBody<{ email?: string }>(request);
    const email = (body?.email || '').trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return errorResponse('Please enter a valid email address.', 400);
    }

    const user = await env.DB.prepare('SELECT id, email, name FROM users WHERE email = ? LIMIT 1')
      .bind(email)
      .first<{ id: string; email: string; name: string }>();

    if (user) {
      const rawToken = generateRandomToken(32);
      const tokenHash = await hashToken(rawToken);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();

      await env.DB.prepare(
        'INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)'
      )
        .bind(tokenHash, user.id, expiresAt)
        .run();

      const appUrl = (env.APP_URL || new URL(request.url).origin || 'https://brainary.io').replace(
        /\/+$/,
        ''
      );
      const resetLink = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

      if (env.RESEND_API_KEY?.trim()) {
        try {
          const from = env.EMAIL_FROM?.trim() || 'Brainary <no-reply@brainary.io>';
          await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${env.RESEND_API_KEY.trim()}`,
            },
            body: JSON.stringify({
              from,
              to: [user.email],
              subject: 'Reset your Brainary password',
              html: `
                <div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0a0a0c;color:#e2e8f0;border-radius:12px;">
                  <h2 style="color:#22d3ee;margin-top:0;">Reset your Brainary password</h2>
                  <p>Hi ${user.name || 'there'},</p>
                  <p>We received a request to reset your password for your <strong>brainary.io</strong> account. This link expires in 1 hour.</p>
                  <p style="margin:24px 0;">
                    <a href="${resetLink}" style="background:#06b6d4;color:#000;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700;display:inline-block;">Reset Password</a>
                  </p>
                  <p style="font-size:12px;color:#94a3b8;">If you didn't request this, you can safely ignore this email.</p>
                </div>
              `,
            }),
          });
        } catch (emailErr) {
          console.error('[forgot-password] Email delivery failed:', emailErr);
        }
      } else {
        console.log(
          `[forgot-password] RESEND_API_KEY not configured. Reset link generated for user ${user.id}: ${appUrl}/reset-password?token=[redacted]`
        );
      }
    }

    // Always return generic success to prevent account enumeration
    return jsonResponse({
      success: true,
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  } catch (err: any) {
    console.error('[forgot-password] Error:', err);
    return errorResponse('Unable to process password reset request.', 500);
  }
};

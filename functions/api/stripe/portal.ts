import { getAuthenticatedUser } from '../../_lib/auth';
import { errorResponse, jsonResponse } from '../../_lib/http';
import { stripeRequest } from '../../_lib/stripe';
import type { PagesContext } from '../../_lib/types';

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;

  try {
    const user = await getAuthenticatedUser(request, env);
    if (!user) {
      return errorResponse('Authentication required.', 401);
    }

    if (!env.STRIPE_SECRET_KEY?.trim()) {
      return errorResponse('Stripe billing is not configured yet.', 503);
    }

    if (!user.stripe_customer_id) {
      return errorResponse('No billing profile found yet. Choose a plan first to manage billing.', 400);
    }

    const appUrl = (env.APP_URL || 'https://brainary.io').replace(/\/+$/, '');
    const portalSession = await stripeRequest<{ id: string; url: string }>(
      env,
      'POST',
      '/billing_portal/sessions',
      {
        customer: user.stripe_customer_id,
        return_url: `${appUrl}/dashboard`,
      }
    );

    return jsonResponse({
      success: true,
      url: portalSession.url,
    });
  } catch (err: any) {
    console.error('[stripe/portal] Error:', err);
    return errorResponse(err?.message || 'Failed to create billing portal session.', 500);
  }
};

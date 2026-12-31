import { getAuthenticatedUser } from '../../_lib/auth';
import { errorResponse, jsonResponse, readJsonBody } from '../../_lib/http';
import { getBillingPlans, stripeRequest } from '../../_lib/stripe';
import type { PagesContext } from '../../_lib/types';

const LEGACY_PLAN_ALIAS: Record<string, string> = {
  daily: 'daily_pass',
  weekly: 'weekly_pro',
  monthly: 'pro_monthly',
  yearly: 'pro_yearly',
};

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;

  try {
    const user = await getAuthenticatedUser(request, env);
    if (!user) {
      return errorResponse('Please sign in to subscribe.', 401);
    }

    if (!env.STRIPE_SECRET_KEY?.trim()) {
      return errorResponse('Stripe billing is not configured yet.', 503);
    }

    const body = await readJsonBody<{
      priceId?: string;
      planKey?: string;
      plan?: string;
    }>(request);

    const plans = await getBillingPlans(env);
    let selectedPlan =
      plans.find((p) => p.stripePriceId === body?.priceId) ||
      plans.find((p) => p.planKey === body?.planKey);

    if (!selectedPlan && body?.plan) {
      const aliasKey = LEGACY_PLAN_ALIAS[body.plan.toLowerCase()] || body.plan.toLowerCase();
      selectedPlan = plans.find((p) => p.planKey === aliasKey);
    }

    if (!selectedPlan) {
      return errorResponse('Invalid subscription plan selected.', 400);
    }

    // Ensure Stripe Customer exists for this user
    let stripeCustomerId = user.stripe_customer_id;
    if (!stripeCustomerId) {
      const customer = await stripeRequest<{ id: string }>(env, 'POST', '/customers', {
        email: user.email,
        name: user.name,
        'metadata[user_id]': user.id,
        'metadata[app]': 'brainary',
      });
      stripeCustomerId = customer.id;
      await env.DB.prepare('UPDATE users SET stripe_customer_id = ? WHERE id = ?')
        .bind(stripeCustomerId, user.id)
        .run();
    }

    const appUrl = (env.APP_URL || 'https://brainary.io').replace(/\/+$/, '');
    const successUrl = `${appUrl}/dashboard?billing=success`;
    const cancelUrl = `${appUrl}/pricing?billing=cancel`;

    const session = await stripeRequest<{ id: string; url: string }>(
      env,
      'POST',
      '/checkout/sessions',
      {
        mode: 'subscription',
        customer: stripeCustomerId,
        client_reference_id: user.id,
        'line_items[0][price]': selectedPlan.stripePriceId,
        'line_items[0][quantity]': 1,
        success_url: successUrl,
        cancel_url: cancelUrl,
        allow_promotion_codes: 'true',
        'metadata[user_id]': user.id,
        'metadata[plan_key]': selectedPlan.planKey,
        'metadata[plan_name]': selectedPlan.name,
        'metadata[billing_interval]': selectedPlan.billingInterval,
        'subscription_data[metadata][user_id]': user.id,
        'subscription_data[metadata][plan_key]': selectedPlan.planKey,
        'subscription_data[metadata][plan_name]': selectedPlan.name,
        'subscription_data[metadata][billing_interval]': selectedPlan.billingInterval,
      }
    );

    return jsonResponse({
      success: true,
      sessionId: session.id,
      url: session.url,
    });
  } catch (err: any) {
    console.error('[stripe/checkout] Error:', err);
    return errorResponse(err?.message || 'Failed to create checkout session.', 500);
  }
};

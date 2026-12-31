import { errorResponse, jsonResponse } from '../../_lib/http';
import { getBillingPlans } from '../../_lib/stripe';
import type { PagesContext } from '../../_lib/types';

export const onRequestGet = async (context: PagesContext): Promise<Response> => {
  try {
    const plans = await getBillingPlans(context.env);
    return jsonResponse({
      success: true,
      publishableKey: context.env.STRIPE_PUBLISHABLE_KEY || null,
      plans,
    });
  } catch (err: any) {
    console.error('[billing/plans] Error:', err);
    return errorResponse('Failed to load billing plans.', 500);
  }
};

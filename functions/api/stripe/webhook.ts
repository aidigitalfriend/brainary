import { errorResponse, jsonResponse } from '../../_lib/http';
import {
  stripeRequest,
  syncSubscriptionToD1,
  verifyStripeWebhookSignature,
} from '../../_lib/stripe';
import type { PagesContext } from '../../_lib/types';

export const onRequestPost = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;

  try {
    const webhookSecret = env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return errorResponse('Webhook secret not configured.', 503);
    }

    const rawBody = await request.text();
    const sigHeader = request.headers.get('Stripe-Signature');
    const isValid = await verifyStripeWebhookSignature(rawBody, sigHeader, webhookSecret);

    if (!isValid) {
      return errorResponse('Invalid Stripe webhook signature.', 400);
    }

    const event: any = JSON.parse(rawBody);
    const eventId: string = event.id;
    const eventType: string = event.type;
    const obj: any = event.data?.object;

    if (!eventId || !eventType || !obj) {
      return errorResponse('Malformed Stripe event.', 400);
    }

    // Idempotency guard
    const alreadyProcessed = await env.DB.prepare(
      'SELECT stripe_event_id FROM billing_events WHERE stripe_event_id = ? LIMIT 1'
    )
      .bind(eventId)
      .first();

    if (alreadyProcessed) {
      return jsonResponse({ received: true, duplicate: true });
    }

    let affectedUserId: string | null = null;

    switch (eventType) {
      case 'checkout.session.completed': {
        const userId = obj.client_reference_id || obj.metadata?.user_id || null;
        const customerId =
          typeof obj.customer === 'string' ? obj.customer : obj.customer?.id || null;
        const subscriptionId =
          typeof obj.subscription === 'string'
            ? obj.subscription
            : obj.subscription?.id || null;

        if (userId && customerId) {
          await env.DB.prepare(
            'UPDATE users SET stripe_customer_id = COALESCE(?, stripe_customer_id) WHERE id = ?'
          )
            .bind(customerId, userId)
            .run();
        }

        if (subscriptionId && env.STRIPE_SECRET_KEY?.trim()) {
          const sub = await stripeRequest(env, 'GET', `/subscriptions/${subscriptionId}`);
          affectedUserId = await syncSubscriptionToD1(env, sub, userId);
        } else if (userId) {
          affectedUserId = userId;
          await env.DB.prepare(
            `UPDATE users
             SET stripe_customer_id = COALESCE(?, stripe_customer_id),
                 stripe_subscription_id = COALESCE(?, stripe_subscription_id),
                 plan_name = COALESCE(?, plan_name),
                 billing_interval = COALESCE(?, billing_interval),
                 subscription_status = 'active'
             WHERE id = ?`
          )
            .bind(
              customerId,
              subscriptionId,
              obj.metadata?.plan_name || null,
              obj.metadata?.billing_interval || null,
              userId
            )
            .run();
        }
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        affectedUserId = await syncSubscriptionToD1(env, obj);
        break;
      }

      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const subscriptionId =
          typeof obj.subscription === 'string'
            ? obj.subscription
            : obj.subscription?.id ||
              obj.parent?.subscription_details?.subscription ||
              null;
        const customerId =
          typeof obj.customer === 'string' ? obj.customer : obj.customer?.id || null;

        if (subscriptionId && env.STRIPE_SECRET_KEY?.trim()) {
          const sub = await stripeRequest(env, 'GET', `/subscriptions/${subscriptionId}`);
          affectedUserId = await syncSubscriptionToD1(env, sub);
        } else if (customerId) {
          const nextStatus = eventType === 'invoice.paid' ? 'active' : 'past_due';
          const userRow = await env.DB.prepare(
            'SELECT id FROM users WHERE stripe_customer_id = ? LIMIT 1'
          )
            .bind(customerId)
            .first<{ id: string }>();
          if (userRow) {
            affectedUserId = userRow.id;
            await env.DB.prepare('UPDATE users SET subscription_status = ? WHERE id = ?')
              .bind(nextStatus, userRow.id)
              .run();
          }
        }
        break;
      }

      default:
        break;
    }

    await env.DB.prepare(
      `INSERT OR IGNORE INTO billing_events (stripe_event_id, event_type, user_id, payload_summary)
       VALUES (?, ?, ?, ?)`
    )
      .bind(eventId, eventType, affectedUserId, `${eventType}:${obj.id || ''}`)
      .run();

    return jsonResponse({ received: true, eventType, affectedUserId });
  } catch (err: any) {
    console.error('[stripe/webhook] Error:', err);
    return errorResponse(err?.message || 'Webhook processing error.', 500);
  }
};

import { safeJsonParse } from './http';
import type { Env } from './types';

export interface BillingPlan {
  planKey: string;
  name: string;
  description: string;
  stripeProductId: string;
  stripePriceId: string;
  amountCents: number;
  currency: string;
  billingInterval: 'day' | 'week' | 'month' | 'year';
  badge: string | null;
  isPopular: boolean;
  features: string[];
  sortOrder: number;
}

const PRICE_ENV_MAP: Record<string, keyof Env> = {
  daily_pass: 'STRIPE_PRICE_DAILY_PASS',
  weekly_pro: 'STRIPE_PRICE_WEEKLY_PRO',
  starter_monthly: 'STRIPE_PRICE_STARTER_MONTHLY',
  pro_monthly: 'STRIPE_PRICE_PRO_MONTHLY',
  starter_yearly: 'STRIPE_PRICE_STARTER_YEARLY',
  pro_yearly: 'STRIPE_PRICE_PRO_YEARLY',
};

export function isSubscriptionActive(
  status: string | null | undefined,
  currentPeriodEnd?: string | null
): boolean {
  const normalized = (status || '').toLowerCase();
  if (normalized !== 'active' && normalized !== 'trialing') {
    return false;
  }
  if (currentPeriodEnd) {
    const endMs = Date.parse(currentPeriodEnd);
    if (Number.isFinite(endMs) && endMs + 24 * 60 * 60 * 1000 < Date.now()) {
      return false;
    }
  }
  return true;
}

export async function getBillingPlans(env: Env): Promise<BillingPlan[]> {
  const res = await env.DB.prepare(
    `SELECT plan_key, name, description, stripe_product_id, stripe_price_id,
            amount_cents, currency, billing_interval, badge, is_popular, features_json, sort_order
     FROM billing_plans
     WHERE active = 1
     ORDER BY sort_order ASC`
  ).all<any>();

  return (res.results || []).map((row) => {
    const envKey = PRICE_ENV_MAP[row.plan_key];
    const envOverride = envKey ? (env[envKey] as string | undefined)?.trim() : undefined;
    return {
      planKey: row.plan_key,
      name: row.name,
      description: row.description,
      stripeProductId: row.stripe_product_id,
      stripePriceId: envOverride || row.stripe_price_id,
      amountCents: Number(row.amount_cents),
      currency: row.currency || 'usd',
      billingInterval: row.billing_interval,
      badge: row.badge || null,
      isPopular: Boolean(row.is_popular),
      features: safeJsonParse<string[]>(row.features_json, []),
      sortOrder: Number(row.sort_order || 0),
    };
  });
}

export async function stripeRequest<T = any>(
  env: Env,
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  formParams?: Record<string, string | number | boolean | undefined>
): Promise<T> {
  const secretKey = env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error('Stripe is not configured (STRIPE_SECRET_KEY missing).');
  }

  let body: string | undefined;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secretKey}`,
  };

  if (formParams && method === 'POST') {
    const pairs: string[] = [];
    for (const [k, v] of Object.entries(formParams)) {
      if (v === undefined) continue;
      pairs.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
    }
    body = pairs.join('&');
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
  }

  const res = await fetch(`https://api.stripe.com/v1${path}`, {
    method,
    headers,
    ...(body ? { body } : {}),
  });

  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Stripe API error (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  webhookSecret: string,
  toleranceSeconds = 300
): Promise<boolean> {
  if (!signatureHeader || !webhookSecret) return false;

  const parts = signatureHeader.split(',');
  let timestamp = '';
  const signatures: string[] = [];

  for (const part of parts) {
    const [key, value] = part.trim().split('=');
    if (key === 't' && value) timestamp = value;
    if (key === 'v1' && value) signatures.push(value);
  }

  if (!timestamp || signatures.length === 0) return false;

  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > toleranceSeconds) {
    return false;
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(webhookSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signedPayload));
  const expectedHex = Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return signatures.some((sig) => timingSafeHexEqual(sig.toLowerCase(), expectedHex));
}

export async function syncSubscriptionToD1(
  env: Env,
  subscription: any,
  fallbackUserId?: string | null
): Promise<string | null> {
  const stripeCustomerId =
    typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer?.id || null;
  const stripeSubscriptionId = subscription.id || null;
  const status: string = subscription.status || 'none';

  const firstItem = subscription.items?.data?.[0];
  const price = firstItem?.price || subscription.plan;
  const priceId: string | null = price?.id || null;
  const rawInterval: string | null =
    price?.recurring?.interval || price?.interval || subscription.metadata?.billing_interval || null;

  // Period end (handle both classic current_period_end and API 2025+ item-level current_period_end)
  const periodEndUnix: number | null =
    subscription.current_period_end ||
    firstItem?.current_period_end ||
    subscription.ended_at ||
    null;
  const currentPeriodEnd = periodEndUnix ? new Date(periodEndUnix * 1000).toISOString() : null;

  // Resolve friendly plan name from D1 billing_plans or metadata
  let planName: string | null =
    subscription.metadata?.plan_name || price?.metadata?.plan_name || null;
  let billingInterval: string | null = rawInterval;

  if (priceId) {
    const planRow = await env.DB.prepare(
      'SELECT name, billing_interval FROM billing_plans WHERE stripe_price_id = ? LIMIT 1'
    )
      .bind(priceId)
      .first<{ name: string; billing_interval: string }>();
    if (planRow) {
      planName = planRow.name;
      billingInterval = planRow.billing_interval;
    }
  }
  if (!planName && billingInterval) {
    planName = `Brainary ${billingInterval.charAt(0).toUpperCase() + billingInterval.slice(1)} Plan`;
  }

  // Resolve user ID via metadata -> fallbackUserId -> stripe_customer_id -> stripe_subscription_id
  let userId: string | null =
    subscription.metadata?.user_id || fallbackUserId || null;

  if (!userId && stripeCustomerId) {
    const byCust = await env.DB.prepare(
      'SELECT id FROM users WHERE stripe_customer_id = ? LIMIT 1'
    )
      .bind(stripeCustomerId)
      .first<{ id: string }>();
    if (byCust) userId = byCust.id;
  }

  if (!userId && stripeSubscriptionId) {
    const bySub = await env.DB.prepare(
      'SELECT id FROM users WHERE stripe_subscription_id = ? LIMIT 1'
    )
      .bind(stripeSubscriptionId)
      .first<{ id: string }>();
    if (bySub) userId = bySub.id;
  }

  if (!userId) return null;

  await env.DB.prepare(
    `UPDATE users
     SET stripe_customer_id = COALESCE(?, stripe_customer_id),
         stripe_subscription_id = COALESCE(?, stripe_subscription_id),
         plan_name = COALESCE(?, plan_name),
         billing_interval = COALESCE(?, billing_interval),
         subscription_status = ?,
         current_period_end = COALESCE(?, current_period_end)
     WHERE id = ?`
  )
    .bind(
      stripeCustomerId,
      stripeSubscriptionId,
      planName,
      billingInterval,
      status,
      currentPeriodEnd,
      userId
    )
    .run();

  return userId;
}

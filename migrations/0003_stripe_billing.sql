-- Brainary Stripe Billing Schema (Cloudflare D1)
PRAGMA foreign_keys = ON;

ALTER TABLE users ADD COLUMN stripe_customer_id TEXT;
ALTER TABLE users ADD COLUMN stripe_subscription_id TEXT;
ALTER TABLE users ADD COLUMN plan_name TEXT;
ALTER TABLE users ADD COLUMN billing_interval TEXT;
ALTER TABLE users ADD COLUMN subscription_status TEXT NOT NULL DEFAULT 'none';
ALTER TABLE users ADD COLUMN current_period_end TEXT;

CREATE INDEX IF NOT EXISTS idx_users_stripe_customer ON users(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_users_stripe_subscription ON users(stripe_subscription_id);

CREATE TABLE IF NOT EXISTS billing_plans (
  plan_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  stripe_product_id TEXT NOT NULL,
  stripe_price_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'usd',
  billing_interval TEXT NOT NULL,
  badge TEXT,
  is_popular INTEGER NOT NULL DEFAULT 0,
  features_json TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

INSERT OR REPLACE INTO billing_plans (
  plan_key, name, description, stripe_product_id, stripe_price_id,
  amount_cents, currency, billing_interval, badge, is_popular, features_json, sort_order, active
) VALUES
(
  'daily_pass',
  'Daily Pass',
  'Full 24-hour Brainary Canvas Studio access across all 4 AI providers and live browser previews.',
  'prod_Vuh8G6qYy54pmi',
  'price_1UsrkC5u6UeBHEtIi3ctWjIC',
  299,
  'usd',
  'day',
  '24h Access',
  0,
  '["Full Canvas Studio IDE & Sandpack Preview","Gemini, Mistral, xAI & OpenAI access","D1 cloud project saves & ZIP export","Cancel anytime"]',
  1,
  1
),
(
  'weekly_pro',
  'Weekly Pro',
  '7-day full Brainary Studio access with multi-file workspaces, D1 cloud saves, and AI code tools.',
  'prod_Vuh8mAOIX0vWmk',
  'price_1UsrkD5u6UeBHEtI3tHHFDQI',
  999,
  'usd',
  'week',
  'Sprint Ready',
  0,
  '["Everything in Daily Pass","Unlimited multi-file workspaces","AI error analysis, tests & refactoring","Priority SSE streaming"]',
  2,
  1
),
(
  'starter_monthly',
  'Starter Monthly',
  'Monthly plan for indie builders: Canvas Studio, D1 project persistence, and 4 AI providers.',
  'prod_Vuh8SRYCHg29hc',
  'price_1UsrkD5u6UeBHEtIog1cnAYE',
  1900,
  'usd',
  'month',
  'Indie',
  0,
  '["Full Canvas Studio & CodeMirror 6 IDE","Gemini, Mistral, xAI & OpenAI models","Persistent D1 projects & chat history","TOTP 2FA account security"]',
  3,
  1
),
(
  'pro_monthly',
  'Pro Monthly',
  'Full-power monthly plan with priority streaming, unlimited saved workspaces, and all AI tools.',
  'prod_Vuh8ztcAg6PUV7',
  'price_1UsrkE5u6UeBHEtICDcFZbkt',
  3900,
  'usd',
  'month',
  'Most Popular',
  1,
  '["Everything in Starter Monthly","Priority multi-provider AI streaming","AI code analysis, test & refactor suite","Priority access to Phase 2 hosting & R2"]',
  4,
  1
),
(
  'starter_yearly',
  'Starter Yearly',
  'Annual Starter plan (save ~21% vs monthly) with full Canvas Studio and D1 cloud persistence.',
  'prod_Vuh8OgK6hQsMto',
  'price_1UsrkF5u6UeBHEtINubtHjjd',
  18000,
  'usd',
  'year',
  'Save 21%',
  0,
  '["All Starter Monthly features","Billed once annually ($15/mo effective)","Persistent D1 workspaces & chat history","Cancel anytime in billing portal"]',
  5,
  1
),
(
  'pro_yearly',
  'Pro Yearly',
  'Best-value annual Pro plan (save ~23% vs monthly) with priority AI streaming and full access.',
  'prod_Vuh82eA2w3tiN8',
  'price_1UsrkF5u6UeBHEtIEhD00eaT',
  36000,
  'usd',
  'year',
  'Best Value · Save 23%',
  1,
  '["All Pro Monthly features","Billed once annually ($30/mo effective)","Priority AI streaming across all 4 providers","Early access to upcoming hosting & collab"]',
  6,
  1
);

CREATE TABLE IF NOT EXISTS billing_events (
  stripe_event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  user_id TEXT,
  payload_summary TEXT,
  processed_at TEXT NOT NULL DEFAULT (datetime('now'))
);

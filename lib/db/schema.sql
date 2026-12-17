-- n1co billing schema.
-- Idempotent: safe to re-run. Does not DROP existing tables.
-- scripts/migrate-db.mjs renames a legacy Paddle-shaped customers/subscriptions
-- pair to *_paddle_legacy before applying this file, so historical rows stay.

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL UNIQUE,
  name TEXT,
  phone TEXT,
  n1co_customer_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS checkout_sessions (
  id TEXT PRIMARY KEY,
  order_reference TEXT NOT NULL UNIQUE,
  plan_key TEXT NOT NULL,
  billing_cycle TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('self_serve', 'custom_link')),
  customer_name TEXT,
  customer_email TEXT,
  customer_phone TEXT,
  payment_link_url TEXT,
  subscription_link_id TEXT,
  n1co_order_id TEXT,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_checkout_sessions_status ON checkout_sessions (status);
CREATE INDEX IF NOT EXISTS idx_checkout_sessions_email ON checkout_sessions (customer_email);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  customer_id TEXT REFERENCES customers (id),
  n1co_subscription_id TEXT UNIQUE,
  plan_key TEXT NOT NULL,
  billing_cycle TEXT NOT NULL,
  status TEXT NOT NULL,
  subscription_link_id TEXT,
  checkout_session_id TEXT REFERENCES checkout_sessions (id),
  amount_cents INTEGER,
  currency TEXT NOT NULL DEFAULT 'USD',
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_customer_id ON subscriptions (customer_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions (status);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  subscription_id TEXT REFERENCES subscriptions (id),
  checkout_session_id TEXT REFERENCES checkout_sessions (id),
  n1co_order_id TEXT UNIQUE,
  order_reference TEXT,
  amount_cents INTEGER,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  payload_hash TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

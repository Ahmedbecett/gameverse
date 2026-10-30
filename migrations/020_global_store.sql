-- G1 (Global Platform P1): premium store, PayPal payments, refunds, memberships, personal library.
-- STRICTLY ADDITIVE: new tables only. No existing table, column, row or constraint is touched.

/* ---------------- Premium store ---------------- */
CREATE TABLE IF NOT EXISTS gameverse.products (
  id               SERIAL PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE,
  kind             TEXT NOT NULL DEFAULT 'game'
                   CHECK (kind IN ('game','dlc','bundle','season_pass','cosmetic')),
  title            TEXT NOT NULL,
  description      TEXT NOT NULL DEFAULT '',
  i18n             JSONB NOT NULL DEFAULT '{}',   -- {"ar":{"title":..,"description":..}, ...} extensible to any locale
  cover_image      TEXT NOT NULL DEFAULT '',
  price_cents      INTEGER NOT NULL CHECK (price_cents >= 0),
  compare_at_cents INTEGER CHECK (compare_at_cents IS NULL OR compare_at_cents >= price_cents),
  currency         TEXT NOT NULL DEFAULT 'USD',
  game_id          INTEGER REFERENCES gameverse.games(id) ON DELETE SET NULL,
  delivery         TEXT NOT NULL DEFAULT 'library' CHECK (delivery IN ('library','download_key','external_code')),
  metadata         JSONB NOT NULL DEFAULT '{}',
  status           TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_status_idx ON gameverse.products (status);

/* ---------------- Orders & payments ---------------- */
CREATE TABLE IF NOT EXISTS gameverse.orders (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  status         TEXT NOT NULL DEFAULT 'created'
                 CHECK (status IN ('created','approved','paid','fulfilled','refunded','canceled','failed')),
  currency       TEXT NOT NULL DEFAULT 'USD',
  subtotal_cents INTEGER NOT NULL CHECK (subtotal_cents >= 0),
  discount_cents INTEGER NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  total_cents    INTEGER NOT NULL CHECK (total_cents >= 0),
  paypal_order_id TEXT UNIQUE,
  paid_at        TIMESTAMPTZ,
  fulfilled_at   TIMESTAMPTZ,
  canceled_at    TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_user_idx ON gameverse.orders (user_id);
CREATE INDEX IF NOT EXISTS orders_status_idx ON gameverse.orders (status);

CREATE TABLE IF NOT EXISTS gameverse.order_items (
  id             SERIAL PRIMARY KEY,
  order_id       UUID NOT NULL REFERENCES gameverse.orders(id) ON DELETE CASCADE,
  product_id     INTEGER NOT NULL REFERENCES gameverse.products(id) ON DELETE RESTRICT,
  title_snapshot TEXT NOT NULL,
  unit_cents     INTEGER NOT NULL CHECK (unit_cents >= 0),
  qty            INTEGER NOT NULL DEFAULT 1 CHECK (qty BETWEEN 1 AND 10),
  UNIQUE (order_id, product_id)
);

CREATE TABLE IF NOT EXISTS gameverse.payments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id          UUID NOT NULL REFERENCES gameverse.orders(id) ON DELETE CASCADE,
  provider          TEXT NOT NULL DEFAULT 'paypal',
  paypal_capture_id TEXT UNIQUE,          -- duplicate-transaction protection at DB level
  status            TEXT NOT NULL CHECK (status IN ('pending','completed','declined','refunded','partially_refunded')),
  amount_cents      INTEGER NOT NULL CHECK (amount_cents >= 0),
  currency          TEXT NOT NULL DEFAULT 'USD',
  raw               JSONB NOT NULL DEFAULT '{}',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_order_idx ON gameverse.payments (order_id);

/* Webhook audit + duplicate-event protection (event_id is unique per PayPal event). */
CREATE TABLE IF NOT EXISTS gameverse.payment_events (
  id           SERIAL PRIMARY KEY,
  event_id     TEXT NOT NULL UNIQUE,
  event_type   TEXT NOT NULL,
  resource_id  TEXT,
  raw          JSONB NOT NULL DEFAULT '{}',
  received_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS gameverse.refunds (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id       UUID NOT NULL REFERENCES gameverse.payments(id) ON DELETE CASCADE,
  paypal_refund_id TEXT UNIQUE,
  amount_cents     INTEGER NOT NULL CHECK (amount_cents >= 0),
  currency         TEXT NOT NULL DEFAULT 'USD',
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','failed')),
  reason           TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

/* ---------------- Memberships ---------------- */
CREATE TABLE IF NOT EXISTS gameverse.membership_plans (
  id          SERIAL PRIMARY KEY,
  tier        TEXT NOT NULL CHECK (tier IN ('free','plus','pro')),
  interval    TEXT NOT NULL CHECK (interval IN ('month','year')),
  name        TEXT NOT NULL,
  price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  currency    TEXT NOT NULL DEFAULT 'USD',
  paypal_plan_id TEXT,
  benefits    JSONB NOT NULL DEFAULT '{}',
  active      BOOLEAN NOT NULL DEFAULT true,
  UNIQUE (tier, interval)
);

CREATE TABLE IF NOT EXISTS gameverse.subscriptions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  plan_id                INTEGER NOT NULL REFERENCES gameverse.membership_plans(id) ON DELETE RESTRICT,
  paypal_subscription_id TEXT UNIQUE,
  status                 TEXT NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending','active','past_due','suspended','canceled','expired')),
  current_period_start   TIMESTAMPTZ,
  current_period_end     TIMESTAMPTZ,
  cancel_at_period_end   BOOLEAN NOT NULL DEFAULT false,
  canceled_at            TIMESTAMPTZ,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS subscriptions_user_idx ON gameverse.subscriptions (user_id);

/* Effective membership — the ONLY server-side source of truth for benefits. */
CREATE TABLE IF NOT EXISTS gameverse.memberships (
  user_id         UUID PRIMARY KEY REFERENCES gameverse.users(id) ON DELETE CASCADE,
  tier            TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free','plus','pro')),
  source          TEXT NOT NULL DEFAULT 'free' CHECK (source IN ('free','subscription','manual')),
  subscription_id UUID REFERENCES gameverse.subscriptions(id) ON DELETE SET NULL,
  since           TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at      TIMESTAMPTZ
);

/* ---------------- Personal library ---------------- */
CREATE TABLE IF NOT EXISTS gameverse.library_items (
  id             SERIAL PRIMARY KEY,
  user_id        UUID NOT NULL REFERENCES gameverse.users(id) ON DELETE CASCADE,
  kind           TEXT NOT NULL CHECK (kind IN ('purchase','free_claim','membership_perk')),
  product_id     INTEGER NOT NULL REFERENCES gameverse.products(id) ON DELETE CASCADE,
  granted_by_order UUID REFERENCES gameverse.orders(id) ON DELETE SET NULL,
  granted_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at     TIMESTAMPTZ,             -- set on refund; history is never deleted
  UNIQUE (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS library_user_idx ON gameverse.library_items (user_id);

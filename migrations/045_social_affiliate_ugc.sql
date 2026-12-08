-- Social graph, affiliate program, UGC levels. Idempotent.

CREATE TABLE IF NOT EXISTS public.friendships (
  user_id    uuid NOT NULL,
  friend_id  uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, friend_id),
  CHECK (user_id <> friend_id)
);
CREATE INDEX IF NOT EXISTS idx_friendships_friend ON public.friendships (friend_id);

CREATE TABLE IF NOT EXISTS public.friend_requests (
  id         bigserial PRIMARY KEY,
  from_id    uuid NOT NULL,
  to_id      uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (from_id, to_id),
  CHECK (from_id <> to_id)
);
CREATE INDEX IF NOT EXISTS idx_friend_requests_to ON public.friend_requests (to_id);

CREATE TABLE IF NOT EXISTS public.direct_messages (
  id         bigserial PRIMARY KEY,
  from_id    uuid NOT NULL,
  to_id      uuid NOT NULL,
  body       text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at    timestamptz NULL
);
CREATE INDEX IF NOT EXISTS idx_dm_pair ON public.direct_messages (from_id, to_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dm_unread ON public.direct_messages (to_id) WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS public.user_presence (
  user_id    uuid PRIMARY KEY,
  state      text NOT NULL DEFAULT 'offline' CHECK (state IN ('offline','online','in-game')),
  game_slug  text NULL,
  last_seen  timestamptz NOT NULL DEFAULT now()
);

-- Affiliate
CREATE TABLE IF NOT EXISTS public.affiliates (
  user_id         uuid PRIMARY KEY,
  ref_code        text NOT NULL UNIQUE,
  tier            text NOT NULL DEFAULT 'starter'
                  CHECK (tier IN ('starter','bronze','silver','gold')),
  pending_cents   integer NOT NULL DEFAULT 0 CHECK (pending_cents >= 0),
  paid_cents      integer NOT NULL DEFAULT 0 CHECK (paid_cents >= 0),
  clicks_30d      integer NOT NULL DEFAULT 0,
  signups_30d     integer NOT NULL DEFAULT 0,
  sales_30d       integer NOT NULL DEFAULT 0,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.affiliate_attribution (
  id             bigserial PRIMARY KEY,
  ref_code       text NOT NULL,
  visitor_hash   text NOT NULL,
  clicked_at     timestamptz NOT NULL DEFAULT now(),
  buyer_id       uuid NULL,
  purchased_at   timestamptz NULL,
  order_cents    integer NULL,
  commission_cents integer NULL,
  UNIQUE (ref_code, visitor_hash)
);
CREATE INDEX IF NOT EXISTS idx_aff_attr_buyer ON public.affiliate_attribution (buyer_id);

-- UGC levels
CREATE TABLE IF NOT EXISTS public.ugc_levels (
  id           bigserial PRIMARY KEY,
  author_id    uuid NOT NULL,
  slug         text NOT NULL UNIQUE,
  title        text NOT NULL,
  doc          jsonb NOT NULL,
  hash         text NOT NULL,
  par          integer NOT NULL,
  plays        integer NOT NULL DEFAULT 0,
  likes        integer NOT NULL DEFAULT 0,
  status       text NOT NULL DEFAULT 'published'
               CHECK (status IN ('draft','published','removed')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ugc_status_plays ON public.ugc_levels (status, plays DESC);

CREATE TABLE IF NOT EXISTS public.ugc_level_plays (
  level_id   bigint NOT NULL REFERENCES public.ugc_levels(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL,
  score      integer NOT NULL DEFAULT 0,
  seconds    integer NOT NULL DEFAULT 0,
  played_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (level_id, user_id, played_at)
);

-- helper: slugify title
CREATE OR REPLACE FUNCTION public.slugify(p_text text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT lower(regexp_replace(regexp_replace(trim(p_text), '[^a-zA-Z0-9]+', '-', 'g'), '-+', '-', 'g'));
$$;

# GameVerse — Global Expansion Roadmap (R101 proposal)

Owner question (2026-10-21): "ماذا تقترح أن نضيف لنجعل المنصة عالمية؟"
Status: PROPOSAL — nothing implemented yet; awaiting owner's bundle choice.
Constraints honored: free domain + Vercel only, web-only, AdSense public surfaces,
no fake stats/accounts, Gmail-only registration, EN default + AR optional RTL.

## Bundle A — Compliance & technical reach (revenue + indexing impact first)
- A1. EEA consent banner with Google Consent Mode v2 (self-built, free).
  Why: AdSense cannot fully serve EEA traffic without consent signals; Google policy.
- A2. hreflang alternates + per-locale sitemap entries once locales exist (B).
- A3. Open Graph / Twitter cards per game (cover images already exist) + share buttons
  (WhatsApp / Telegram / X) on game pages.
- A4. Self-hosted lite analytics: pageview table + visitor country from
  `x-vercel-ip-country` header; admin-only view in owner monitoring page.
  Why: real data to order translation priority; zero third-party cost.

## Bundle B — Languages
- B1. UI locales: es, fr, pt-BR, tr, id (+ existing en, ar with RTL).
  Auto-detect via Accept-Language, manual switcher persisted in cookie.
- B2. Multi-language game copy: `title/description/long_description` per locale
  (JSONB column or locale table), fallback to EN.
- B3. hreflang + localized sitemaps; locale-aware canonical.

## Bundle C — Community & retention (all real, server-verified)
- C1. Global leaderboards per play-game from play_sessions (weekly + all-time),
  podium cards on game pages + /leaderboards index.
- C2. Ratings (1–5) + text reviews by registered users only, one per user per game;
  Review aggregate schema on game pages (SEO stars).
- C3. Achievements + daily challenges verified server-side; profile badges.
- C4. Public player profiles (username, best scores, badges) with shareable URL.

## Bundle D — Distribution & content cadence
- D1. PWA: manifest + service worker (installable, offline shell) — web-only compliant.
- D2. Brevo weekly digest newsletter (opt-in at registration + profile toggle).
- D3. Partner follow-ups (Azerion/Poki/itch replies) + /press kit page.
- D4. Content: finish 12-originals list; +2 verified OSS downloads/month; devlog posts
  (long-tail SEO), each with lastmod in sitemap.

## Suggested execution order
A (1–4) → C1+C2 → B → C3+C4 → D.
Rationale: unlock EEA ad revenue and measurable geo data first; build return-visit
loops before spending translation effort; distribution last but continuous.

## Owner-side prerequisites (as before)
- GSC property verification (steps delivered R98) + Bing Webmaster + Yandex.
- Partnership replies and any store/press accounts remain owner actions (R89/R90).

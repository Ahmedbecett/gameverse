# Cloudflare free-plan rules — ready to paste when the eu.org domain lands

Owner action checklist (account creation and DNS delegation belong to the owner;
these are the exact rules **I** prepared so the switch is a 20-minute job, per the
R114 global-delivery plan in `docs/global-delivery.md`).

Trigger: eu.org delegation confirmed (follow-up date 2026-11-07) → point the zone's
NS records at Cloudflare (free plan), then add `www`/root as a **proxied** CNAME to
`cname.vercel-dns.com` (Vercel domain stays the origin). Nothing below costs money.

## 1. Cache rules (Rules → Cache rules / Configuration rules)
| Match | Setting | Why |
|---|---|---|
| URI Path starts with `/covers/` OR `/icons/` OR `/marketing/` OR `/dl/` | Cache eligibility: eligible · Edge TTL: 1 year · Browser TTL: 1 year | Mirrors the immutable `Cache-Control` headers Vercel already sends (verified R114); puts the art on Cloudflare's edge worldwide |
| URI Path starts with `/api/` | Bypass cache | Every API is dynamic/authed |
| URI Path equals `/` OR starts with `/games` OR `/play` OR `/profile` OR `/leaderboards` | Bypass cache (HTML) | SSR pages are force-dynamic and personalized by cookie; HTML stays at Vercel edge |

## 2. Speed
- **Auto Minify**: off (Next ships pre-minified bundles).
- **Brotli**: on. **HTTP/2 to origin**: on. **0-RTT**: on. **HTTP/3 (QUIC)**: on.
- **Polish**: off on free plan anyway — do not enable "Rocket Loader" (it can break inline module scripts in the PWA shell).

## 3. Security (free tier)
- SSL/TLS mode: **Full (strict)** — Vercel serves valid certs; never "Flexible".
- Always Use HTTPS: on. Minimum TLS 1.2.
- Bot Fight Mode: on (known bots only).
- WAF: free plan has no custom rules beyond 5 — reserve them for `/api/auth/*` rate shaping if abuse appears; the app already rate-limits server-side (`src/lib/rate-limit.ts`), Cloudflare is only a second layer.
- Turnstile: **do not** add site-wide; the app has its own SVG captcha for email OTP.

## 4. What NOT to do (honesty notes from R114)
- Do not move Vercel function regions blindly — SSR pages query Neon on every request;
  region choice must follow real visitor geography from `gameverse.pageviews.country`
  (admin → analytics → top countries), and only after a measured A/B against the
  current baseline (suites + manual TTFB samples).
- Do not enable "Cache Everything" on HTML — it would serve one visitor's personalized
  shell to everyone (the exact bug class our tests guard against).
- Keep the verified Vercel host `gameverse-henna.vercel.app` attached and serving
  until `gamevers.is-pro.dev` is verified and switched over. Cloudflare is only
  the DNS layer, not a separate origin; do not change the accepted CNAME.

## 5. Post-switch verification (10 minutes)
1. `curl -sI https://<domain>/covers/pixel-peaks.jpg | grep -i 'cf-cache-status'` → HIT/MISS then HIT.
2. `GET /api/edge/ping` still returns a region (edge runtime unchanged).
3. Run both suites (`node tests/run.mjs <base>`) against the new domain — identical pass counts.
4. Admin → analytics: country list starts filling from the Cloudflare-served traffic
   (beacon is first-party, unaffected by the proxy).

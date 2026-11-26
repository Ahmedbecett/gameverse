# GameVerse — Your Games. Your World.

A real, production game platform: original HTML5 games playable in the browser, open-source
titles linked to their official release artifacts (never re-hosted), and a studio admin area
for publishing and moderation. No mock data, no fake stats — every counter on the site is a
live database count of real events.

## Stack
- Next.js 15 (App Router) + React 19 + TypeScript (strict) + Tailwind CSS 4
- PostgreSQL on Neon (schema `gameverse`, additive to the owner's existing instance)
- Firebase Authentication (Google) — same project as the owner's other products
- Vercel hosting (free tier, global edge/anycast)
- Brevo transactional email (admin OTP codes)
- Google AdSense readiness gated behind env keys (no units before approval)

## Local run
```bash
npm install
cp .env.example .env.local   # then fill real values (chmod 600)
npm run migrate
npm run seed
npm run dev
```

## Deploy
```bash
vercel link && vercel --prod
npm run test:functional https://<your-deployment>
```
Required Vercel envs: `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `ADMIN_EMAIL`, `BREVO_API_KEY`,
`MAIL_SENDER`, `FIREBASE_SERVICE_ACCOUNT_JSON`, `ADS_ENABLED`, `ADSENSE_PUBLISHER`,
`ADSENSE_ADS_TXT`, `NEXT_PUBLIC_ADSENSE_PUBLISHER`, `NEXT_PUBLIC_GV_AD_SLOTS`,
`ADMIN_RATE_LIMIT_PER_HOUR`. Names only live in `.env.example`.

## Official domain
The live production origin is `https://gameverse-henna.vercel.app` (verified Vercel domain, HTTPS).
The custom domain `https://gamevers.is-pro.dev` is already attached to the Vercel
project with its CNAME in place, but Vercel still requires a root-domain TXT record
that only the owner of `is-pro.dev` can add. Until Vercel reports it `verified`,
the site continues to serve normally on the Vercel origin and no 308 redirect is active.

`NEXT_PUBLIC_SITE_URL` is the single source of truth for canonical URLs, sitemap,
robots.txt, Open Graph, JSON-LD, share links and PayPal return URLs. Once the
custom domain is verified, changing only that env value to
`https://gamevers.is-pro.dev` makes it primary and automatically arms the 308
redirect from the old host. No code rebuild, database migration or data loss.

## Content rules enforced by design
- Downloadable games link official release pages/artifacts; link health is verified by real
  HTTP checks at seed time and from the admin "Verify all links" action.
- Ratings, play sessions and download counts come only from real user events.
- External playable games (if an admin adds one) run in a sandboxed iframe
  (`sandbox="allow-scripts allow-pointer-lock"`) — no same-origin access to the GameVerse session.
- Admin is protected server-side: middleware 307 + session verification + `role='admin'`
  check on every admin API; rate limits on all write endpoints.

## SEO
Per-game canonical URLs, Open Graph, `VideoGame` JSON-LD (aggregateRating only when real
reviews exist), `/sitemap.xml`, `/robots.txt` (admin/api/profile disallowed), Arabic RTL +
French locales via cookie, dark/light themes.

## Monetization
Stage 1 (AdSense): ownership snippet + `/ads.txt` are live; ad units render only after Google
approval AND once real unit ids are pasted into `GV_AD_SLOTS`. See
`docs/adsense-pre-submission-checklist.md`.

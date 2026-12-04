# GameVerse — Global Gaming Platform, Digital Store, Indie Dev Portal & 25 Original HTML5 Games

**Live Official Domain:** https://gameverse.dpdns.org  
**Origin Mirror:** https://gameverse-henna.vercel.app  
**Direct Android App (APK):** https://gameverse.dpdns.org/dl/gameverse-2.7.0.apk  

GameVerse is a complete, production-ready international gaming ecosystem combining **25 in-house original HTML5 browser games**, **verified PC & Android open-source game downloads**, a **PayPal-powered digital store & recurring Plus/Pro memberships**, a **self-service indie developer publishing portal with automated security scanning**, a **social player community**, and a **native Android shell**.

Every statistic on GameVerse (sessions, leaderboards, ratings, downloads, studio telemetry, and store revenue) is backed by real PostgreSQL records — zero mock data or fake counters.

---

## Key Platform Capabilities

- **26 Exclusive Original HTML5 Games (`src/games/engines/*.ts`):** 100% in-house TypeScript Canvas engines with procedural graphics & runtime WebAudio synthesis across Bubble Shooter, Block Blast Puzzle, Smart Chess vs AI, Klondike Solitaire, Drift Racing, Cyber Arcade Soccer, Tactical Tank Arena, Katana Reflex, Platformer, Tower Defense, Bullet-Heaven Survivor, Pinball, Match-3, Artillery, Mini-Golf, Sokoban, Space Shooter, Breakout, and Logic Puzzles.
- **Verified Legal Downloads (`/downloads`, `/game-store`):** Curated open-source PC & Android games linked strictly to official GitHub/developer releases with automated HTTP link-health verification and 16:9 WebP cover art.
- **Digital Store & Paid Memberships (`/store`, `/membership`):** Full server-side **PayPal Orders v2 & Subscriptions v1** integration (cart, checkout, cryptographic webhook verification, instant library unlocking, Plus/Pro recurring tiers, and admin refunds).
- **Self-Service Indie Developer Portal (`/developers`, `/dev`):** Studio registration, HTML5 ZIP upload (stored in PostgreSQL `BYTEA`), automated ZIP-bomb/credential-access security scanner, moderation workflow, and live developer stats.
- **Community & Retention (`/community`, `/leaderboards`, `/challenges`):** Player posts, comments, reactions, follows, notifications, daily challenges, server-verified achievements, public player profiles, and opt-in weekly Brevo email digests.
- **Global SEO & 7 Languages:** Full UI support for **EN, AR (native RTL), FR, ES, PT-BR, TR, ID**, dynamic `/sitemap.xml`, `hreflang` alternates, Open Graph cards, and Schema.org `VideoGame` & `NewsArticle` JSON-LD.
- **Compliant Multi-Mode Advertising:** Google AdSense + Google Consent Mode v2 (EEA/UK GDPR) + isolated opaque-origin `/partner-frame` sandboxing for secondary ad partners.
- **PWA + Native Android App (`android-app/`):** Installable PWA + zero-dependency Java Android WebView shell (API 34) with offline auto-retry and instant OTA web updates.

---

## Tech Stack

- **Framework:** Next.js 15.5 (App Router) + React 19 + TypeScript 5.9 (`strict`) + Tailwind CSS 4
- **Database:** PostgreSQL (`pg` 8.16, dedicated `gameverse` schema, idempotent SQL migrations)
- **Auth & Security:** Passwordless Email OTP via Brevo + custom SVG Captcha + SHA-256 server sessions + rate limiting + GDPR export/delete
- **Payments:** PayPal REST API v2/v1 (Checkout, Subscriptions, Webhooks, Refunds)
- **Hosting:** Vercel Global Edge + Custom SSL Domain (`https://gameverse.dpdns.org`) + Vercel Cron (`/api/cron/digest`, `/api/cron/memberships`)

---

## Quick Start (Local Development)

```bash
npm install
cp .env.example .env.local   # Fill DATABASE_URL, NEXT_PUBLIC_SITE_URL, ADMIN_EMAIL, BREVO_API_KEY (chmod 600)
npm run migrate              # Applies all SQL migrations idempotently
npm run seed                 # Seeds categories, originals, and verified OSS games
npm run dev
```

## Quality Assurance & Deployment

```bash
npm run typecheck
npm run audit
npm run test:engine
npm run test:database
npm run test:webhooks
npm run test:zip
npm run build
```

## Content Rules Enforced by Design

- Every bundled cover image passes `npm run audit` (`16:9` aspect ratio, `.webp`, `<= 260 KB`) and renders through `<GameCover>` with graceful fallback.
- Downloadable games link official release pages/artifacts; link health is verified by real HTTP checks at seed time and from the admin "Verify all links" action.
- Ratings, play sessions and download counts come only from real user events.
- External playable games run in a sandboxed iframe (`sandbox="allow-scripts allow-pointer-lock"`) — no same-origin access to the GameVerse session.
- Admin is protected server-side: middleware 307 + session verification + `role='admin'` check on every admin API; rate limits on all write endpoints.

## Documentation & Acquisition Handover

- **Acquisition Prospectus & Valuation:** [`docs/ACQUISITION_MEMO.md`](docs/ACQUISITION_MEMO.md)
- **Buyer Handover & Operations Runbook:** [`docs/HANDOVER_GUIDE.md`](docs/HANDOVER_GUIDE.md)
- **M&A Outreach Log & Marketplace Listing Copy:** [`docs/OUTREACH_EMAILS.md`](docs/OUTREACH_EMAILS.md)
- **Android Build & Signing Guide:** [`docs/android-release.md`](docs/android-release.md)
- **Advertising & AdSense Architecture:** [`docs/ads.md`](docs/ads.md)

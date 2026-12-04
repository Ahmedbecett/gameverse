# GameVerse — Confidential Acquisition Memorandum & Technical Prospectus

**Asset Name:** GameVerse (Web Gaming Platform, Digital Store, Developer Portal, Community & Native Android App)  
**Live Official Domain:** https://gameverse.dpdns.org  
**Origin Mirror:** https://gameverse-henna.vercel.app  
**Direct Android APK:** https://gameverse.dpdns.org/dl/gameverse-2.7.0.apk  
**Sale Type:** 100% Full Asset & Intellectual Property Acquisition (Turnkey Handover)  
**Asking Price:** **$19,500 USD** *(Open to serious offers / flexible terms via Escrow.com or marketplace escrow)*  
**Transition Support:** 30 days of complimentary post-sale engineering & operational handover support  
**Contact / Founder:** Ahmed Becetti — ahmedbecetti41@gmail.com | WhatsApp: +213 784 302 071  

---

## 1. Executive Summary

**GameVerse** is a complete, production-deployed, multi-revenue international gaming ecosystem built on a modern serverless stack (**Next.js 15 App Router, React 19, TypeScript Strict, Tailwind CSS 4, and PostgreSQL**).

Unlike typical content or arcade templates that scrape or embed unverified third-party iframes, GameVerse combines **five high-value digital business pillars in a single unified codebase**:

1. **26 In-House Proprietary HTML5 Games ("GameVerse Originals")** — 100% owned IP (~9,500+ lines of custom TypeScript Canvas game engines with procedural runtime graphics, WebAudio sound synthesis, and 16:9 WebP cover art — zero third-party copyright dependencies, unreleased on any external portal).
2. **Curated Legal PC & Android Open-Source Download Hub (`/downloads`, `/game-store`)** — Automated HTTP link-health verification pointing strictly to official developer releases (Mindustry, Unciv, SuperTuxKart, Shattered Pixel Dungeon, Warzone 2100, OpenRA, Luanti, SuperTux, Xonotic, 0 A.D., etc.) with free-licensed screenshots and attribution.
3. **E-Commerce Store & Recurring SaaS Memberships** — End-to-end **PayPal Orders v2 & Subscriptions v1** server-side integration (digital products, DLCs, bundles, Plus $3.99/mo & Pro $7.99/mo tiers, automated library fulfillment, cryptographic webhook verification, and one-click admin refunds).
4. **Self-Service Indie Developer Portal (`/developers` & `/dev`)** — Independent studios can register, upload HTML5 ZIP builds (stored directly in PostgreSQL `BYTEA` for serverless compatibility), pass an automated security & anti-ZIP-bomb scanner, undergo admin moderation, and track live game telemetry.
5. **Social Community, Gamification & Native Android App** — Posts, comments, reactions, player follows, notifications, global/weekly leaderboards, daily challenges, server-verified achievements, 7-language UI localization (including full Arabic RTL), plus a lightweight signed **Native Android WebView Shell (`android-app/`)** that updates instantaneously with every web deployment.

---

## 2. Valuation Rationale ($19,500 USD)

GameVerse is priced well below its clean-room engineering replacement cost ($55,000–$80,000+ at standard studio rates) to offer an immediate, high-upside turnkey acquisition for an HTML5 game publisher, gaming studio, media buyer, or SaaS operator:

| Asset Component | Engineering / IP Scope | Standalone Replacement Value |
|---|---|---|
| **26 Proprietary Original HTML5 Games** | 100% owned source code, physics, AI, procedural art, WebAudio & luxury 16:9 WebP covers across high-RPM casual & arcade genres (Bubble Shooter, Block Blast, Chess vs AI, Klondike Solitaire, Drift Racing, Arcade Soccer, Tank Arena, Katana Reflex, Platformer, Tower Defense, Survivor, Pinball, Match-3, Artillery, Sokoban, Mini-Golf) | $26,000 – $39,000 |
| **Full-Stack Platform & DB Architecture** | ~23,000+ LOC TypeScript/React, 27 idempotent SQL migrations, auth, sessions, rate-limiting, SEO/JSON-LD, 7 locales | $15,000 – $22,000 |
| **Store, Subscriptions & Ad Stack** | Server-side PayPal Checkout + Subscriptions + Webhooks + Refunds; Google AdSense + Google Consent Mode v2 + isolated sandboxed ad-partner frames | $6,000 – $10,000 |
| **Self-Service Dev Portal + Security Scanner** | Studio onboarding, ZIP parser/scanner, BYTEA serverless asset delivery, audit logs, studio analytics | $5,000 – $8,000 |
| **Native Android Shell + QA Suite** | Zero-dependency Java Android project (API 34, APK/AAB build scripts, offline fallback) + automated DB/audit/E2E assertions | $3,000 – $5,000 |
| **Total Estimated Replacement Cost** | **~265 source files · Zero technical debt · 100% clean IP** | **$55,000 – $84,000** |
| **Target Asking Price** | **Turnkey Acquisition (All Assets Included)** | **$19,500 USD (Negotiable)** |

---

## 3. Complete Technical Specifications

### Architecture & Tech Stack
- **Frontend & SSR:** Next.js 15.5 (App Router), React 19.1, TypeScript 5.9 (`strict: true`), Tailwind CSS 4.1
- **Backend:** Next.js Serverless Route Handlers (`/api/*`) + Edge-compatible Middleware
- **Database:** Managed PostgreSQL (`pg` 8.16, dedicated `gameverse` schema, 27 sequential idempotent SQL migrations)
- **Authentication:** Passwordless 6-digit Email OTP via Brevo API + custom SVG Captcha + SHA-256 hashed server-side sessions (30-day HTTP-only cookies, active session management & instant revocation, GDPR JSON data export & cascade account deletion)
- **Hosting & Infrastructure:** Vercel Global Edge Network on verified custom HTTPS domain `https://gameverse.dpdns.org` (runs cleanly on Free/Hobby or Pro tier; near-$0/month baseline operating cost)
- **PWA & Mobile:** Installable Progressive Web App (`manifest.webmanifest` + Service Worker `sw.js`) + Native Android App (`app.gameverse.mobile`, Target SDK 34)

### Portfolio of 26 Exclusive "GameVerse Originals" (100% Buyer-Owned IP)
Every game engine lives in `src/games/engines/*.ts` with zero external asset royalties and 100% global exclusivity:
1. **Prism Pop** (`prism-pop.ts`): Neon crystal hex-grid Bubble Shooter with wall-bounce laser sight, orb swapper, and ceiling-avalanche cluster physics.
2. **Block Nova** (`block-nova.ts`): Modern 8×8 Block Blast polyomino puzzle with touch-lift drag, ghost previews, and multi-line supernova streak multipliers.
3. **Royal Gambit** (`royal-gambit.ts`): Full FIDE Chess vs AI (check/checkmate/stalemate, castling, en-passant, promotion) powered by an Alpha-Beta Minimax engine across 3 skill tiers.
4. **Solitaire Luxe** (`solitaire-luxe.ts`): VIP 7-column Klondike Solitaire with one-tap smart auto-move, multi-card drag-and-drop, and undo.
5. **Tokyo Drift Neon** (`tokyo-drift.ts`): Midnight cyberpunk circuit drift racer built on 2D slip-angle physics, glowing skid ribbons, x5 drift combos, and NOS boost.
6. **Cyber Striker** (`cyber-striker.ts`): High-voltage 1v1 neon arcade soccer with elastic stadium post physics, shockwave power-shots, and dash tackles.
7. **Iron Vanguard** (`iron-vanguard.ts`): Dual-axis tactical sci-fi hover-tank arena with wall-ricochet plasma shells, destructible steel cover, and escalating waves.
8. **Blade Blitz** (`blade-blitz.ts`): High-speed neon katana reflex arcade with multi-hit blitz combos, Hyper Frenzy prism showers, and spiked Void Bombs.
9. **Pixel Peaks** (`pixel-peaks.ts`): Multi-level side-scrolling tile platformer with coyote time, double-jump, moving platforms, and enemies.
10. **Star Siege** (`star-siege.ts`): Wave-based arcade space shooter with weapon drops, killstreak multipliers, and multi-phase Mothership bosses.
11. **Jewel Quest** (`jewel-quest.ts`): 8×8 match-3 puzzle with line blasters, color bombs, cascade multipliers, and 12 themed levels.
12. **Nitro Street** (`nitro-street.ts`): Top-down night street racer against rubber-banded AI rivals with nitro boost physics.
13. **Shadow Dash** (`shadow-dash.ts`): Parallax neon-city endless runner with barriers, laser gates, and hover drones.
14. **Rune Bastion** (`rune-bastion.ts`): Strategic tower defense with 3 upgradeable rune tower classes and 12 escalating waves + Siege Beast boss.
15. **Pocket Putt** (`pocket-putt.ts`): 6-hole physics mini-golf with sand traps, water hazards, moving gates, and par/birdie/eagle scoring.
16. **Dune Duel** (`dune-duel.ts`): Turn-based artillery combat against AI with dynamic wind and permanent destructible terrain craters.
17. **Nova Horde** (`nova-horde.ts`): Bullet-heaven auto-shooter survivor with XP shards, stackable level-up cards, and 5-minute boss run.
18. **Silver Tilt** (`silver-tilt.ts`): Circle-vs-segment physics pinball table with spring plunger, pop bumpers, slingshots, and rollover jackpot.
19. **Crate Courier** (`crate-courier.ts`): 8-warehouse Sokoban logic puzzle with par bonuses and unlimited move undo.
20. **Orbit Catch** (`orbit-catch.ts`): Orbital space-station arcade defender with dash-reverse mechanics.
21. **Meteor Catch** (`meteor-catch.ts`): Cosmic star-catcher & meteor-dodger arcade challenge with combo multipliers.
22. **Brick Storm** (`brick-storm.ts`): Weather-escalating neon breakout arcade game.
23. **NumFuse** (`numfuse.ts`): Sliding-tile 2048-style mathematical fusion puzzle.
24. **Pixel Trail** (`pixel-trail.ts`): 3-stage precision platformer challenge.
25. **Memory Grid** (`memory-grid.ts`): Timed concentration card-matching arcade puzzle.
26. **Neon Lane** (`neon-lane.ts`): High-speed endless highway traffic dodger.

### Built-In Monetization Engines (4 Revenue Streams Ready)
1. **Display Advertising (Google AdSense + Multi-Network):**
   - Built-in Google Consent Mode v2 (EEA/UK GDPR compliant).
   - Dynamic `/ads.txt` route, AdSense slot gating, sponsored native cards (`rel="sponsored"`), and isolated opaque-origin `/partner-frame` sandboxing for secondary ad networks.
2. **Digital Game Store (`/store`, `/cart`, `/checkout`):**
   - Sell games, DLCs, bundles, season passes, and cosmetics with server-verified PayPal Orders v2 checkout and instant personal library (`gameverse.library_items`) unlocking.
3. **Recurring Paid Memberships (`/membership`):**
   - Tiered SaaS plans (**Plus**: $3.99/mo or $35.99/yr; **Pro**: $7.99/mo or $71.99/yr) with automated PayPal Subscriptions provisioning script (`scripts/provision-paypal-plans.mjs`), return-sync, and daily hygiene cron.
4. **Indie Developer Publishing Hub (`/developers` & `/partners`):**
   - Ready to monetize via B2B sponsored game placements, distribution partnerships, and developer revenue-share splits.

---

## 4. Integrity & Legal Cleanliness Guarantees

- **Zero Fake Metrics:** Every play count, leaderboard score, review rating, studio stat, and revenue figure on GameVerse queries live PostgreSQL rows—no hardcoded or inflated numbers anywhere in the codebase.
- **100% Clean Licensing & IP:** All 26 Original games are coded from scratch in-house and have never been licensed or distributed to third-party portals. Downloadable games are open-source titles linked directly to official GitHub releases, and commercial pointers attribute official stores.
- **Low Operating Overhead:** Runs on serverless Postgres (Neon/Supabase free tier) + Vercel + Brevo free transactional tier (< $5/month fixed overhead at current scale).

---

## 5. Included Assets in the Sale

- Full GitHub repository & complete commit/migration history (`Next.js` web platform + `android-app` native project)
- Full exclusive Intellectual Property (IP) & copyright assignment for all **26 GameVerse Originals** and brand assets
- Live custom domain **`gameverse.dpdns.org`** (account transfer + ownership certificate) & Vercel deployment configuration
- Production PostgreSQL database schema & data dump (`migrations/001` through `032` + seeders & operational scripts)
- Android Release Keystore & signing credentials for seamless app updates (`gameverse-2.7.0.apk` / AAB)
- Telegram community channel (`t.me/GameVerseGames`) + `HANDOVER_GUIDE.md` + **30 days of direct founder technical support** post-closing

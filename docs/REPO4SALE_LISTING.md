# GameVerse — Repo4Sale Listing Package

Copy-paste package for publishing `Ahmedbecett/gameverse` on [repo4sale.com](https://repo4sale.com).
Scope of this sale: **source code + delivery/handover guide** (`HANDOVER_GUIDE.md` included in repo).
Excluded from this listing: custom domain, Android release keystore, Telegram channel, live database dump, 30-day founder support (these belong to the full turnkey acquisition in `ACQUISITION_MEMO.md` at $19,500).

---

## 1. Listing Title

```
GameVerse — Full-Stack Gaming Platform: 26 Original HTML5 Games, Store, PayPal Memberships & Community (Next.js 15 + PostgreSQL)
```

Shorter alternative (if the form limits length):

```
GameVerse — Production Gaming Platform with 26 Original HTML5 Games (Next.js 15 + PostgreSQL)
```

---

## 2. Price

| Field | Value |
|---|---|
| **Regular License** | **$4,999** |
| **Extended License** | **$9,999** |

**Rationale:** Repo4Sale takes a 5% seller payout fee (buyers also pay 10% at checkout).
- The full turnkey acquisition (domain + keystore + DB + 30-day support) is listed separately at $19,500 in the Acquisition Memorandum — this marketplace listing is code + handover docs only, so it must be priced well below that.
- Replacement cost of the code alone is $55,000–$84,000 per the memo's engineering breakdown.
- $4,999 positions it above the $10–$100 toy listings on the marketplace while staying impulse-buyable for studios/agencies; Extended License doubles as the "priority support + full IP assignment" tier.

Adjust freely before publishing — the price field is editable.

---

## 3. Description (short — card / search snippet)

```
GameVerse is a production-deployed, ad-free gaming ecosystem built with Next.js 15, React 19, TypeScript strict mode, Tailwind CSS 4 and PostgreSQL. It ships with 26 proprietary HTML5 Canvas game engines (~9,600 lines of original TypeScript with procedural WebAudio sound), a verified open-source downloads hub, a PayPal-powered digital store with recurring Plus/Pro memberships, a self-service indie developer portal with an automated ZIP security scanner, a player community with leaderboards and achievements, 7-language UI (full Arabic RTL), a native Android WebView shell, and an 11-panel admin suite. Zero fake metrics: every counter is queried live from PostgreSQL. Complete HANDOVER_GUIDE included — runs locally in under 45 minutes.
```

---

## 4. Description (long — listing body, Markdown)

````markdown
# GameVerse — Complete Production Gaming Platform

**A turnkey, revenue-ready gaming ecosystem:** instant browser games, a curated legal downloads hub, a digital store with recurring PayPal memberships, an indie developer portal, and a full social community — all in one Next.js 15 codebase.

## What's Included

- **26 proprietary HTML5 games** (`src/games/engines/*.ts`) — 100% original TypeScript, ~9,600 lines of Canvas engine code with procedural WebAudio synthesis: Chess vs AI (Alpha-Beta Minimax), Tower Defense, Drift Racing, Match-3, Solitaire, Pinball, Breakout, Space Shooter, Platformer, Sokoban, Mini-Golf, Artillery and more. Zero third-party asset royalties.
- **Full web platform** — Next.js 15 App Router, React 19, TypeScript 5.9 strict, Tailwind CSS 4. ~23,700 lines across 251 source files.
- **PostgreSQL backend** — 29 idempotent SQL migrations, dedicated schema, seeders, and operational scripts (`npm run migrate && npm run seed`).
- **PayPal monetization** — Orders v2 checkout for games/DLC/bundles, Subscriptions v1 for Plus ($3.99/mo) and Pro ($7.99/mo) plans, cryptographic webhook verification, server-side refunds, provisioning script included.
- **Indie developer portal** — studio self-onboarding, HTML5 ZIP uploads stored in PostgreSQL BYTEA, automated security/anti-ZIP-bomb scanner, admin moderation queue, sandboxed iframe hosting.
- **Community & gamification** — posts, comments, reactions, follows, notifications, global/weekly leaderboards, daily challenges, server-verified achievements.
- **7 languages with full RTL** — EN, AR, FR, ES, PT-BR, TR, ID.
- **Native Android app** — zero-dependency Java WebView shell (SDK 34) with offline fallback and build scripts (`android-app/`).
- **11-panel admin suite** — games, store, memberships, submissions, moderation, news, analytics, and more.
- **Quality suite** — `npm run typecheck`, production build, functional E2E runner, plus database/webhooks/zip/engine test scripts.
- **`HANDOVER_GUIDE.md`** — step-by-step buyer runbook: environment variables, local setup, admin access, PayPal provisioning, Android release build. Everything a new owner needs to go live.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend/SSR | Next.js 15.5 App Router, React 19.1 |
| Language | TypeScript 5.9 (strict) |
| Styling | Tailwind CSS 4.1 |
| Database | PostgreSQL (pg driver, 29 migrations) |
| Payments | PayPal Orders v2 + Subscriptions v1 |
| Auth | Passwordless email OTP + SHA-256 sessions |
| Email | Brevo transactional API |
| Mobile | Native Android WebView shell (API 34) |
| Hosting | Vercel-ready (`vercel.json` with cron) |

## How to Run (also in HANDOVER_GUIDE.md)

```bash
npm install
cp .env.example .env.local   # set DATABASE_URL, NEXT_PUBLIC_SITE_URL, ADMIN_EMAIL...
npm run migrate
npm run seed
npm run typecheck
npm run build
npm run dev
```

## Integrity Commitments

- **Zero fake metrics** — every play count, rating, leaderboard and revenue figure is read live from real PostgreSQL events. No hardcoded numbers anywhere.
- **Clean IP** — all 26 original games are written from scratch in this repository and have never been licensed to third parties. Downloadable titles are open-source games linked to their official release pages, never re-hosted.
- **No secrets in code** — all credentials are read from environment variables server-side; `.env.example` documents every variable.

## License Terms of This Sale

This is a **proprietary source-code sale**. Purchasing grants you usage rights to the code as described by the license you select at checkout. The upstream repository contains no open-source license grant — third-party open-source game titles referenced by the downloads hub remain under their own upstream licenses.
````

---

## 5. Form Fields

| Field | Value |
|---|---|
| **Category** | `Development` (closest match to the marketplace's categories; alternatives seen: `Learning & Tutorials`) |
| **Topics / Tags** | `nextjs`, `react`, `typescript`, `postgresql`, `gaming`, `html5-games`, `e-commerce`, `paypal`, `saas`, `tailwindcss` |
| **Languages** | auto-detected: TypeScript (~96%), SQL, CSS, JavaScript |
| **License field** | If a dropdown forces a named license, pick the most permissive/custom option available and state in the description that terms follow the purchased license (see §4 "License Terms"). Do **not** tag it MIT/Apache/CC0 — this is a proprietary sale. |

---

## 6. Media Gallery — upload these files (in order)

| # | File | Why |
|---|---|---|
| 1 | `docs/media/hero-showcase.jpg` | Hero / cover image — platform overview |
| 2 | `docs/media/originals-showcase.jpg` | The 26 original games — main selling point |
| 3 | `docs/media/store-community-dev.jpg` | Store + community + developer portal |
| 4 | `docs/media/downloads-showcase.jpg` | Verified downloads hub |
| 5 | `docs/media/architecture-blueprint.png` | Technical depth for engineering buyers |

(Repo4Sale screenshots are uploaded manually from the dashboard; these five are already in the repo and ready to go.)

---

## 7. Publishing Checklist

- [ ] **Install the Repo4Sale GitHub App** from your dashboard (grants access — make sure it can see the **private** repo `Ahmedbecett/gameverse`).
- [ ] Wait for the repo to sync and appear under *My Repositories*.
- [ ] Click **Create Product** / *Post Your Product*.
- [ ] Paste title (§1), price (§2), short description (§3), long description (§4).
- [ ] Fill form fields (§5).
- [ ] Upload the 5 images (§6).
- [ ] Submit for review — Repo4Sale runs AI + manual review for quality/security/IP before going live.
- [ ] After approval, verify the public listing page renders correctly (README tab, file tree, gallery).

## Notes for the Reviewer (optional, paste into any "message to reviewer" box)

```
Private production repository, originally authored 100% in-house by Ahmed Becetti / GameVerse Studio.
No third-party code was copied: the 26 game engines are original TypeScript, and the downloads
section only links to official upstream release pages (no re-hosted binaries). No credentials
are committed; secrets load from environment variables. Full handover documentation is included
at docs/HANDOVER_GUIDE.md.
```

# GameVerse — Global Platform Upgrade · RELEASE REPORT (P8)

Date: 2026-10-30 · Branch: `global-platform` · Base: R135b (`9e1ce57`) — upgrade, not rebuild.

## Commits (chronological)
| Phase | Commit | Scope |
|---|---|---|
| P1 | `30c53db` + `5b9eabb` | Premium store: products, PayPal Checkout (server-side create/verify/capture), orders, library fulfillment, refunds lib |
| P2 | `a361501` | Paid memberships: PayPal Subscriptions end-to-end (plans provisioning script, subscribe/return-sync/cancel/cron), tier benefits server-validated |
| P3 | `a236545` | Community: posts/comments/reactions/follows/notifications/reporting + `/community`, `/notifications` |
| P4–P6 | `49722da` | Dev assets (validated BYTEA uploads) + studio stats; news article pages (JSON-LD, canonical) + admin News CMS + sitemap (news/store/membership/community); admin Store (products/orders/refunds), Memberships, Community moderation, Revenue analytics |
| P7 | `f84b877` | Premium polish: ribbon, focus-visible rings, card hover, prefers-reduced-motion (pure additive CSS) |
| P8 | this commit | Regression run + release report |

## Verification (local, production build `next build` + `next start`)
- **Anon suite: 238 passed / 19 failed** — all 19 are known env-deltas (local DB lacks production game rows/covers/adsense env: covers+CDN headers ×10, production-only games ×7, adsense env ×1, game-cards art ×1). Zero product failures.
- **Authed suite (player + dev + admin + sessions + deletion cookies): 373 passed / 19 failed** — same env-delta set only.
- G1 store, G2 subscriptions, G3 community, G4 dev assets/stats, G5 news/SEO, G6 admin — **all pass in both modes**.
- TypeScript `tsc --noEmit`: clean. Production build: success (no new warnings).

## Real-money artifacts (PayPal SANDBOX — live keys never used)
- Product `PROD-3BW96688TR405952F`; plans: plus/mo `P-1AJ254248K816333ENLSHR7I` $3.99, plus/yr `P-0JH23963RN534250JNLSHR7Q` $35.99, pro/mo `P-1WR41479B0590184PNLSHR7Y` $7.99, pro/yr `P-5X221511PA0521921NLSHSAA` $71.99.
- Verified order `50E12857CR455405P`; subscription lifecycle tested: `I-7BCGNYG1W504` (approve→sync→active→cancel).
- `PAYPAL_WEBHOOK_ID` still **not supplied** — webhook route stays 401 until provided; return-page sync + hourly cron cover state changes meanwhile.

## Honesty guarantees kept
- No fake stats: revenue analytics aggregates real `payments`/`refunds` rows only; dev revenue-share reports `active:false` with honest note.
- Membership page shows `payments_not_configured` note until a plan has a real `paypal_plan_id` (all 4 now have sandbox ids locally).
- Prices/status never trusted from frontend — server-side create/capture/verify everywhere; admin refund executes a real PayPal refund before mirroring locally.
- Moderation = soft-delete (history preserved); no data deletion without approval.

## Ads — UNTOUCHED (owner rule)
`git diff 9e1ce57..HEAD -- src/lib/ads.ts src/lib/adPartners.ts src/components/ads src/components/consent src/app/ads.txt src/app/partner-frame docs/ads.md vercel.json` → **empty**. No ad files, env vars, or CSP lines changed in any phase. Spec §J premium ad-visibility remains OFF pending the owner's one-line approval.

## Deploy checklist (owner approval required — nothing pushed)
1. Merge latest live source (Monetag `4a1d2c6`, `/adtest`) into `global-platform` — must never be reconstructed/lost.
2. Apply migrations to production DB **in order**: `020_store_memberships.sql`, `021_community.sql`, `022_dev_assets_news.sql` (all additive; no destructive statements; backups first).
3. Add env: PayPal (mode=sandbox first), `PAYPAL_WEBHOOK_ID` once registered.
4. Run `scripts/provision-paypal-plans.mjs` against production DB (idempotent).
5. Vercel deploy → smoke: home, /store checkout sandbox, /membership subscribe, /community, /news/article-1, /dev stats+assets, /admin panels.
6. Only after sandbox acceptance: swap to PayPal Live keys (separate approval).

## Known open items
- WEBHOOK_ID missing (owner).
- Buyer-approval browser step for Checkout/Subscriptions best tested by owner on preview with sandbox buyer account.
- Remote Vercel preview deploy deferred: requires owner approval + prod migrations (step 2 above).

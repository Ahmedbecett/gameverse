# GameVerse — Buyer Handover & Operations Runbook

Welcome to **GameVerse**! This document walks the acquiring owner/engineering team through transferring, configuring, deploying, and operating the entire GameVerse ecosystem in under 45 minutes.

---

## 1. Handover Checklist (Closing Day)

1. **Source Code Repository:**
   - Accept GitHub repository transfer (or clone full repository bundle including `android-app/`, `migrations/`, `scripts/`, `public/`, and `tests/`).
2. **PostgreSQL Database (`gameverse` schema):**
   - Option A *(Instant Transfer)*: Transfer ownership of the existing managed PostgreSQL instance (Neon / Supabase).
   - Option B *(Fresh Provisioning)*: Provision a new PostgreSQL 15+ database, set `DATABASE_URL`, and run:
     ```bash
     npm install
     npm run migrate
     npm run seed
     ```
     *(If restoring the live production dump provided at closing, run `pg_restore` or `psql $DATABASE_URL < gameverse_prod_dump.sql`.)*
3. **Environment Variables (Vercel / Hosting):**
   - Copy `.env.example` values into your Vercel Project → **Settings → Environment Variables**:
     - `DATABASE_URL`: Your PostgreSQL connection string
     - `NEXT_PUBLIC_SITE_URL`: Your primary production domain (e.g. `https://gameverse.dpdns.org` or `https://yourdomain.com` — no trailing slash)
     - `ADMIN_EMAIL`: Buyer's Gmail address (automatically receives `role = 'admin'` server-side on login!)
     - `CONTACT_EMAIL`: Public business/support email displayed in Footer, About, Press, Legal & Takedown pages
     - `CONTACT_WHATSAPP` / `CONTACT_WHATSAPP_DISPLAY`: Buyer's WhatsApp number (optional)
     - `TELEGRAM_URL`: Buyer's Telegram community channel URL
     - `BREVO_API_KEY` & `MAIL_SENDER`: Buyer's Brevo (Sendinblue) transactional API key and verified sender email
     - `CRON_SECRET`: Random 32-byte hex string (`openssl rand -hex 32`) for Vercel Cron authentication
4. **Monetization Credentials (Optional — Enable Anytime):**
   - **PayPal Store & Subscriptions:**
     - Create a PayPal REST App at `developer.paypal.com`.
     - Set `PAYPAL_MODE=live` (or `sandbox` for testing), `PAYPAL_CLIENT_ID`, `PAYPAL_SECRET`, and `PAYPAL_WEBHOOK_ID`.
     - Provision the 4 subscription plans automatically into your PayPal account & database:
       ```bash
       PAYPAL_MODE=live PAYPAL_CLIENT_ID=... PAYPAL_SECRET=... DATABASE_URL=... node scripts/provision-paypal-plans.mjs
       ```
   - **Google AdSense & Ad Partners:**
     - Set `ADS_ENABLED=1`, `NEXT_PUBLIC_ADSENSE_PUBLISHER=ca-pub-XXXXXXXXXXXX`, `NEXT_PUBLIC_GV_AD_SLOTS`, and `ADS_TXT` once your domain is approved in Google AdSense.
5. **Android Native App (`android-app/`):**
   - Receive `gameverse-release.keystore` + keystore credentials securely via escrow handover.
   - Update `SITE_URL` in `android-app/build.gradle` if migrating to a new custom domain, then build signed APK/AAB:
     ```bash
     cd android-app && gradle --no-daemon assembleRelease bundleRelease
     ```
   - See `docs/android-release.md` for full Google Play & direct APK instructions.

---

## 2. Local Development & Verification

```bash
# 1. Install dependencies
npm install

# 2. Configure local environment
cp .env.example .env.local
# Edit .env.local with your DATABASE_URL, SITE_URL=http://localhost:3000, ADMIN_EMAIL, BREVO_API_KEY

# 3. Apply all 23 SQL migrations & seed catalog
npm run migrate
npm run seed

# 4. Type-check & production build check
npm run typecheck
npm run build

# 5. Start development server
npm run dev
```

### Automated End-to-End QA Suite
Once deployed or running locally, verify all pages, security gates, SEO tags, and APIs:
```bash
npm run test:functional https://your-deployment-url.vercel.app
```

---

## 3. Accessing the Studio Admin Panel (`/admin`)

1. Sign in at `/login` using the Gmail address configured in `ADMIN_EMAIL`.
2. Navigate to `/admin`.
3. From the Studio Admin Suite you can:
   - Add/edit browser games & open-source downloads, and run **Verify All Links**
   - Create digital store products, inspect orders, view net revenue analytics, and trigger server-side PayPal refunds
   - Manage Plus/Pro membership plans and active subscribers
   - Review indie developer HTML5 ZIP submissions (`/admin/submissions`) and inspect automated security scan reports
   - Publish SEO-optimized articles, reviews, and guides (`/admin/news`)
   - Moderate community posts/comments/reports and trigger the weekly player digest

---

## 4. Zero-Secret Codebase Architecture

- **No hardcoded credentials:** All API keys, database URLs, PayPal secrets, and Brevo keys are read strictly from environment variables on the server (`src/lib/*`).
- **Centralized branding & contact config:** Updating `SITE_URL`, `ADMIN_EMAIL`, `CONTACT_EMAIL`, `CONTACT_WHATSAPP`, and `TELEGRAM_URL` updates canonical URLs, JSON-LD, footers, legal policies, and admin notifications across the entire platform without code edits.
- **Vercel Hobby & Pro Cron Compatibility:** `vercel.json` schedules `/api/cron/digest` (weekly Mondays `0 9 * * 1`) and `/api/cron/memberships` (daily `30 2 * * *`), which works out-of-the-box on both **Vercel Hobby (free)** and **Vercel Pro**. If running on Vercel Pro and you prefer hourly membership reconciliation alongside real-time PayPal Webhooks, you may change `/api/cron/memberships` to `15 * * * *`.

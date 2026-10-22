# Global delivery & "world server" plan (R114, free-tier honest)

## What is already true today
- Vercel serves GameVerse through its **global CDN**: static assets (covers, icons,
  banners, APK) are now `immutable` cached for 1 year at every edge location
  (vercel.json headers, verified by tests).
- `/api/edge/ping` runs on the **edge runtime** and reports the answering region;
  the About page shows it live (EdgeCard) — transparent proof of global delivery.
- SSR pages render in the project's function region and are then distributed by CDN.

## Why we did NOT blindly move the function region
SSR pages query Neon Postgres on every render. Moving functions to Europe while the
database lives elsewhere would add a transatlantic hop per query and could make the
site *slower*. The correct order is: know the DB region, then place functions next
to it, then put a caching proxy in front for the audience's continents.

## The real "world station" steps (all free, ordered)
1. **eu.org domain lands (follow-up 2026-11-07)** → attach it to Vercel (DNS plan v4).
2. **Cloudflare free in front of the domain**: edge cache for HTML (cache rules for
   /games, /categories with short TTL), HTTP/3, Brotli, and analytics per country —
   the closest thing to a "global server" at zero cost. Owner action: Cloudflare
   account + NS switch; I prepare every rule.
3. **Region alignment**: once audience geography is known from pageviews (DZ/EU/ME
   vs US), set Vercel `functionRegion` next to the Neon DB region, or move to a Neon
   project in eu-central-1 (free tier allows it) with a one-time migration I execute.
4. Optional later: edge-cached leaderboard snapshots (revalidate 30s) if DB latency
   ever dominates.

## Measured, not guessed
- `pageviews.country` gives the audience map; `/api/edge/ping` gives serving region;
  immutable headers give asset hit-rates at CDN. Any future change must beat these
  baselines in the integration suite.

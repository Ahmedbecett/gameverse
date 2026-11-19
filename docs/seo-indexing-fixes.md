# Search Console indexing fixes — 2026-11-19

Signals from Google Search Console (`Page indexing`, property `gameverse-henna.vercel.app`):
17 × *Alternate page with proper canonical tag*, 1 × *Soft 404*,
18 × *Crawled — currently not indexed*, 2 × *Excluded by noindex tag*,
56 × *Discovered — currently not indexed*.

## What the code now does

1. **`?lang=xx` self-canonicalises.** The locale is shared as a URL query, so
   Google treats each URL as a page. A localized page must canonicalise to
   itself and list the other locales via hreflang; pointing every locale at the
   English URL is exactly what produced *Alternate page with proper canonical
   tag*. `x-default`/`en` still resolve to the clean URL. The middleware also
   forwards `x-gv-lang`, so metadata and `<html lang>` match the requested
   locale on the first response (no cookie round-trip).
2. **Real category pages.** `/games/category/{racing|puzzle|…}` are indexable
   pages with unique title/description, breadcrumbs and `CollectionPage` JSON-LD.
   Legacy `/games?category=slug` URLs canonicalise to them. Internal links and
   `sitemap.xml` use the clean paths.
3. **Soft 404 eliminated.** An unknown category (`?category=shooting`, `arcade`,
   `survival`, …) now returns a genuine 404 with `noindex,follow` instead of a
   200 with an empty-results template.
4. **Thin search URLs excluded.** `/games?q=…` keeps `follow` but gets
   `noindex`; its canonical stays `/games`. Sort/filter variants consolidate on
   the same page.
5. **Sitemap and crawl surface.** Added categories, active collections, store
   product pages, `/achievements` and every other public canonical page. Cart
   is now `noindex,follow`.
6. **Root canonical fallback.** Pages without their own metadata no longer
   inherit `rel=canonical=/` from the root layout; the middleware pathname is
   used instead.

## Official origin (2026-11-19)
Production remains pinned to the verified Vercel origin
`https://gameverse-henna.vercel.app`. The custom domain `https://gamevers.is-pro.dev`
is attached to the Vercel project but still pending root-domain TXT verification,
so it is deliberately not used for canonical tags, sitemap or links yet. The old
InfinityFree subdomain was removed entirely.
`NEXT_PUBLIC_SITE_URL` is the single switch for every absolute URL. Once Vercel
verifies the custom domain, changing that one env value makes it primary and
arms the 308 redirect from the old host — no code rebuild or data change.

## Owner steps after deploy

- Request indexing in URL Inspection for `/games/category/racing`, `/press`,
  `/developers` and a few game pages.
- Re-check `Page indexing` after 7–14 days. *Discovered — currently not
  indexed* is not an error: it means Google knows the URL, hasn't chosen to
  crawl/render it yet. Fresh sitemaps + internal links are the fix, not more
  `Validate fix` clicks.
- *Excluded by noindex tag* entries are expected (admin, login, profile,
  dashboard, checkout). Leave them.

Verification: `npm run typecheck`, `npm run build` and `npm run test:functional <url>`.

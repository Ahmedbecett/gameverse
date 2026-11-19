# Advertising guide — GameVerse (R134, 2026-10-29)

Everything about ads now lives in **one place**: `src/lib/ads.ts`.
No component contains a hostname, a zone id or a destination URL anymore.
**An unset variable always means "off" — no HTML, no script, no request.**

## What changed on 2026-10-29

| Before | After |
|---|---|
| A ~92svh "large sponsored page" pushed the real content below the fold on `/`, `/games`, `/downloads`… | Removed. Content comes first; at most one compact labelled partner card sits above `<main>`. |
| 3 hardcoded smart links (`data527.click`, `asiafilm.org` ×2) | Removed from the code. Partner cards are now an env-driven list, max 2, `https://` only. |
| Sandboxed `/sponsored-banner` route loading `data527.click/js/responsive.js` in an iframe | Route deleted. No third-party creative document is ever served from the domain. |
| Axiom / Perch / TinyAdz always injected for consented visitors | Loaded only when named in `GV_AD_NETWORKS`. |
| Consent + native-shell gate repeated per component | One server gate: `adGate()` in `src/lib/ads.ts`. |
| `/ads.txt` only from `ADSENSE_ADS_TXT` | `ADS_TXT` (full file) → falls back to `ADSENSE_ADS_TXT` → otherwise **404**. |

## The ad-free rule (unchanged, now enforced in one list)

`/play`, `/login`, `/register`, `/profile`, `/forgot-password`, `/reset-password`,
`/verify`, `/offline`, `/admin`, `/dev`, `/developers`, `/api`
never receive ad markup, ad scripts or ad frames. The native shell
(`GameVerseApp/…` user-agent) and every EEA/UK visitor without consent also get
zero advertising.

## Turning ads on

### 1. AdSense (recommended primary path)
```
ADS_ENABLED=1
NEXT_PUBLIC_ADSENSE_PUBLISHER=ca-pub-XXXXXXXXXXXXXXXX
NEXT_PUBLIC_GV_AD_SLOTS={"home_after_hero":"6130970010","footer":"1234567890"}
ADS_TXT=google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0
```
Slot names currently used by the code: `footer` (layout), `home_top`
(`src/app/page.tsx`), `play_below` (game page + challenges). Adding a new slot
needs nothing but a new entry in the JSON.

### 2. Partner card (house ad)
```
NEXT_PUBLIC_GV_SPONSORED_LINKS=[{"title":"Hosting partner","href":"https://example.com","note":"20% off for GameVerse players"}]
```
Rules enforced in code: max 2 cards, absolute `https://` only, rendered as a
plain `<a target="_blank" rel="sponsored nofollow noopener noreferrer">`.
No script, no iframe, nothing opens automatically.

### 3. Third-party networks (opt-in, one by one)
```
GV_AD_NETWORKS=axiom            # or perch / apitiny, comma-separated
NEXT_PUBLIC_AXIOM_ZONE=AXM-…    # only for axiom
NEXT_PUBLIC_PERCH_SPACE=…       # only for perch
NEXT_PUBLIC_APITINY_SITE_ID=…   # only for apitiny
```
Do not enable a network you have not verified in its own dashboard; with the
variable unset the loader is never emitted, which is the safest state.

## AdSense readiness checklist

- [x] Visible, judgeable content on every page (32 games, original games, about/press/support/news).
- [x] `/privacy` and `/terms` describe exactly what can appear (no dead partner names).
- [x] Ads never on gameplay / auth / admin / developer surfaces.
- [x] Consent Mode v2 + EEA banner in place.
- [x] `/ads.txt` returns 404 instead of a fake declaration until configured.
- [x] No pop-ups, no auto-redirects, no ad-gating of content.
- [ ] Owner: paste publisher id + unit ids, then submit in Search Console/AdSense.

## Verifying a deployment

```bash
node tools/smoke.mjs https://gameverse-henna.vercel.app
```
Checks: cover art 200 (the 2026-10-29 regression), favicon, manifest, sitemap,
robots, ads.txt state, security headers, no removed ad host, no ad on `/play`.

---

# Third-party networks (R135)

Adsterra-style tags (`<script src="https://bauval.org/…">` + `container-<hash>`)
are supported **without ever injecting them into a GameVerse page**:

```
GV_AD_MODE=split
GV_AD_PARTNERS=[{"name":"bauval","src":"https://bauval.org/21/<hash>","container":"container-<hash>","height":250,"routes":["/","/games","/downloads"]}]
```

How it works:

1. `PartnerZone` (server component) checks the shared gate (consent, native shell,
   ad-free routes) **and** the partner's own route allow-list.
2. It renders `<iframe src="/partner-frame?p=bauval&path=/games" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox">`.
   No `allow-same-origin` → the tag gets an **opaque origin** (no cookies, no storage,
   no access to the GameVerse DOM or session). No `allow-top-navigation` → a tag
   that tries to redirect the tab **cannot**.
3. `/partner-frame` only serves the tag for a partner present in `GV_AD_PARTNERS`;
   `?p=` and `?path=` can never carry a URL, so it is not an open proxy.
4. `GV_AD_MODE`: `split` (default — partner on its routes, AdSense elsewhere,
   never both on one page) · `adsense` · `partner` · `mixed`.

**Compliance note:** AdSense policy does not allow its ads on pages that also run
interstitial/pop-up style advertising. `split` keeps the two apart by route; if you
ever set `mixed`, you accept that risk for those pages.

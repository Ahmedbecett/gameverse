# GameVerse — AdSense pre-submission checklist (real checks only)

Status snapshot 2026-10-20 (production: https://gameverse-henna.vercel.app):

- [x] Original content of real value: 4 original playable HTML5 games (own engines, own art)
      + 4 open-source titles with licensing notes and official-source links.
- [x] Privacy Policy live at /privacy (data collected, rights, deletion path).
- [x] Terms of Use live at /terms (third-party rights, acceptable use, advertising policy).
- [x] Contact path live (footer email + WhatsApp of the real owner).
- [x] Navigation complete: home, library, downloads, originals, per-game pages, play pages.
- [x] No copyrighted material re-hosted; downloads link official artifacts only.
- [x] No fake ads, no placeholder units, no incentivized clicks; ad slots render null until approved.
- [x] ads.txt served at /ads.txt with the owner's real publisher line (env-gated).
- [x] Ownership snippet (adsbygoogle.js?client=ca-pub-6858364141205978) in every page head.
- [x] robots.txt + sitemap.xml live; admin/api/profile excluded from indexing.
- [ ] OWNER: add https://gameverse-henna.vercel.app in AdSense → Sites (verification file already deployed at /google16fac1570d0d10bd.html).
- [ ] OWNER: after status flips to Ready, create In-article + Display units and paste ids into GV_AD_SLOTS (JSON), then redeploy.

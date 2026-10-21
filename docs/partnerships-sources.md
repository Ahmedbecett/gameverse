# GameVerse — شراكات الألعاب ومصادر المحتوى (وثيقة تشغيلية)

Case-by-case status: ✅ done · 🟡 prepared/awaiting external party · ⛔ forbidden by policy.
Last update: 2026-10-21. Owner: Ahmed — ahmedbecetti41@gmail.com — WhatsApp +213 784 302 071.

## 1) GameDistribution (Azerion)
- Publisher program: https://www.gamedistribution.com/publishers/
- Embedded links guide: https://gamedistribution.com/publishers/embedded-links/
- Partnership: https://gamedistribution.com/publishers/partnership/ · partnership@azerion.com
- ✅ 2026-10-21: partnership application sent by email from the owner's own Brevo sender
  (ahmedbecetti41@gmail.com → partnership@azerion.com) describing GameVerse, its live URL,
  traffic regions and the requested "Direct Game Integration" track.
- 🟡 Awaiting their reply; on approval we integrate ONLY via the embed URLs/SDK they contractually
  provide (external playKind + sandboxed iframe on our side).
- ⛔ We never copy, scrape or re-host partner game files; ad-revenue share terms are read and
  recorded here before any commercial go-live.

## 2) itch.io (discovery + our publishing)
- HTML5 games: https://itch.io/games/html5 · Creator guide: https://itch.io/docs/creators/html5
- 🟡 Prepared: pitch text for publishing GameVerse originals (docs/partnership-kits.md §itch).
- Rule: a game being on itch.io grants NOTHING; hosting it on GameVerse requires written
  permission from the developer, recorded in `games.permission_proof` (admin field).

## 3) CrazyGames
- Developer portal: https://developer.crazygames.com/ · Docs: https://docs.crazygames.com/
- 🟡 Direction: submit OUR originals to their developer portal (owner account creation required —
  his credentials, his action); prepared kit in docs/partnership-kits.md §crazygames.
- ⛔ Their library is NOT a source we may copy into GameVerse.

## 4) Open-source HTML5 games (GitHub topics)
- https://github.com/topics/html5-game · https://github.com/topics/html5-game-development
- Intake rule (hard): LICENSE must permit commercial use & redistribution; asset licences
  (art/audio/fonts) checked separately; attribution kept when required; unknown licence = ⛔ until
  written permission. Every accepted game stores licence + source + permission in admin fields.

## 5) Download games (PC / Android)
- Official stores only: https://play.google.com/store/games · https://store.steampowered.com/ · https://www.gog.com/
- ✅ Implemented: catalog entries link official store/release pages; `link_status` + `link_checked_at`
  are real HTTP checks (seed time + admin "Verify all links"); download clicks are logged then the
  browser is handed to the official artifact URL. We host no APK/EXE without explicit licence.

## 6) Admin source-governance fields (implemented 2026-10-21, migration 004)
Per game: title/cover/description · type (play/download/original) · developer · **publisher** ·
official source URL · embed URL (only if permitted; rendered sandboxed) · official download URL ·
licence type · **permission_proof** (written permission reference) · status
(draft/review/published/disabled) · last link-check timestamp.
Policy enforced in review: nothing publishes without a working link AND documented rights.
No fake traffic/revenue numbers anywhere (all counters are live DB counts).

## 7) Execution plan status
1. ✅ List of original/licenced HTML5 games live (4 originals + 7 OSS with real releases).
2. ✅ GameDistribution partnership application sent (email, owner's sender).
3. 🟡 Integrate GD games after contract + official embed links.
4. ✅ Download games with official links + health checks.
5. 🟡 Submit GameVerse originals to CrazyGames/itch portals (owner accounts).
6. 🟡 Review ad/revenue-share terms before monetization go-live (AdSense already gated separately).

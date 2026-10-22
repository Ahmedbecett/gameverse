# GameVerse Android — build & release guide (R111)

## Architecture (why the app updates itself)
`android-app/` is a thin **native WebView shell** (`app.gameverse.mobile`, Java, zero
third-party libraries). It loads the live site `https://gameverse-henna.vercel.app`
(`BuildConfig.SITE_URL`). Consequences:

- **Every website deploy is instantly live inside the app** — games, content, i18n,
  fixes. No store review needed for content.
- Only changes to the *shell* (permissions, native chrome, SDK bumps) require a new
  store release.
- Offline: native branded retry page (`assets/offline.html`, auto-retries every 6s).
- External links open in the user's browser; in-site navigation stays in-app.
- File chooser + DownloadManager wired so dev-build uploads and game downloads work.

## Versioning rule
Site version and shell version move in lockstep:
site `v2.7` → `versionName '2.7.0'`, `versionCode 2700` in `android-app/build.gradle`.
Bump both in the same commit that bumps the site release.

## Build prerequisites (free, all local)
- JDK 17, Android SDK (platform 34 + build-tools 34.0.0), Gradle 8.7.
- Signing secrets via env: `GV_KEYSTORE`, `GV_STORE_PASS`, `GV_KEY_ALIAS`, `GV_KEY_PASS`
  (stored in `.nexora/android.env`; keystore at `.nexora/gameverse-release.keystore`,
  backed up privately on Google Drive — **never lose it: updates must reuse it**).

```bash
export JAVA_HOME=<jdk17> ANDROID_HOME=<sdk> GRADLE_USER_HOME=<cache>
export PATH="$JAVA_HOME/bin:<gradle>/bin:$PATH"
set -a && . .nexora/android.env && set +a
cd android-app && gradle --no-daemon assembleRelease bundleRelease
# outputs: build/outputs/apk/release/gameverse-android-release.apk
#          build/outputs/bundle/release/gameverse-android-release.aab
```

Verify signature: `apksigner verify --print-certs <apk>`
Signing SHA-256 (v2.7.0/2700): `ed72c677433deb2e34924b3fd5b2a76f1efbe2bdd544eb7146a803e1b07e1257`

## Publishing paths
1. **Google Play (recommended, owner action):** needs a Play Console developer account
   (one-time USD 25 fee — owner's decision & registration). Upload the **AAB**, point
   the privacy-policy field at `https://gameverse-henna.vercel.app/privacy`,
   content rating: games are non-violent arcade (answer questionnaire honestly),
   target API 34 satisfies current Play requirements.
   *Honest risk note:* Play reviews WebView-based apps for "minimum functionality";
   mitigations in place: fully interactive canvas games, native splash/icon, offline
   shell, downloads. Approval is not guaranteed — if rejected, path 2 stays free.
2. **Free sideload / direct APK:** host the APK as a GitHub release or a `/download`
   link; users install directly (Play Protect shows the standard unknown-source
   prompt). Zero fees, zero review, instant.
3. **Alternative stores** (Amazon Appstore, APKMirror uploads, F-Droid needs public
   source) — optional later; each has its own owner-side account steps.

## Future: Trusted Web Activity (optional)
If Play ever rejects the WebView shell, the sanctioned fallback is a TWA build
(Bubblewrap/PWABuilder) over the same PWA (manifest already shipped at
`/manifest.webmanifest`). It needs `/.well-known/assetlinks.json` containing the
signing SHA-256 fingerprint above.

## Direct download link (free distribution)
The signed APK is also served from the site itself:
`https://gameverse-henna.vercel.app/dl/gameverse-2.7.0.apk`
On every shell rebuild: copy the new APK to `public/dl/gameverse-<version>.apk`,
update the test in `tests/run.mjs` (R111b block) and this doc, then deploy.
Share this link freely — it needs no account and installs straight to the phone.

## On-device test (owner)
`adb install gameverse-android-release.apk` (enable USB debugging), or share the APK
file to the phone and open it.

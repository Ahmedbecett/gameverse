# GameVerse Android — Build & Release Guide

## Architecture
`android-app/` is a lightweight **native Android WebView shell** (`app.gameverse.mobile`, Java, zero third-party dependencies). It loads the live platform `https://gameverse.dpdns.org` (`BuildConfig.SITE_URL`):

- **Instant content updates:** Every web deployment is immediately live inside the Android app — games, store items, localization, and UI updates ship without waiting for store review.
- **Native shell stability:** Only changes to native permissions, splash screen, or SDK target require rebuilding the APK/AAB.
- **Offline fallback:** Branded local retry screen (`assets/offline.html`, automatic reconnect check every 6s).
- **System integration:** External links open in the system browser while platform routes stay in-app; `FileChooser` and `DownloadManager` handle developer build uploads and official game downloads natively.

## Versioning
Platform release tags and Android shell versions move together:
- Platform `v2.7` → `versionName '2.7.0'`, `versionCode 2700` in `android-app/build.gradle`.

## Local Build Prerequisites
- JDK 17, Android SDK (`platforms;android-34` + `build-tools;34.0.0`), Gradle 8.7.
- Signing environment variables: `GV_KEYSTORE`, `GV_STORE_PASS`, `GV_KEY_ALIAS`, `GV_KEY_PASS`.

```bash
export JAVA_HOME=/path/to/jdk-17
export ANDROID_HOME=/path/to/android-sdk
cd android-app && gradle --no-daemon assembleRelease bundleRelease
# Outputs:
#   build/outputs/apk/release/gameverse-android-release.apk
#   build/outputs/bundle/release/gameverse-android-release.aab
```

Verify APK signature:
```bash
apksigner verify --print-certs build/outputs/apk/release/gameverse-android-release.apk
```
Release certificate SHA-256 (`v2.7.0` / `2700`):
`ed72c677433deb2e34924b3fd5b2a76f1efbe2bdd544eb7146a803e1b07e1257`

## Distribution Channels
1. **Direct Official APK (`/dl/gameverse-2.7.0.apk`):**
   Served directly from `https://gameverse.dpdns.org/dl/gameverse-2.7.0.apk` with immutable CDN caching. On each shell version bump, copy the signed APK to `public/dl/gameverse-<version>.apk`.
2. **Google Play Console (AAB):**
   Upload `gameverse-android-release.aab` targeting API 34+, with privacy policy URL `https://gameverse.dpdns.org/privacy`.
3. **Trusted Web Activity (Optional):**
   `manifest.webmanifest` and `sw.js` are already shipped at root; adding `/.well-known/assetlinks.json` with the SHA-256 fingerprint above enables TWA packaging if desired.

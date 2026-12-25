# AGENTS.md — Mandatory Rules for Rema Subscriptions (Rebill)

Every AI agent working on this repository in ANY future session MUST read and obey these rules strictly before making changes or building releases.

---

## Rule 1 — Identity & Signing Lock (NEVER Break Updates or Wipe User Data)
- **NEVER** modify `appId` (`com.rema.subscriptions`), `server.hostname` (`localhost`), or `server.androidScheme` (`https`) in `capacitor.config.json`.
- **NEVER** modify `applicationId` or `namespace` (`com.rema.subscriptions`) in `android/app/build.gradle`.
- **NEVER** regenerate, delete, or overwrite `android/release.keystore` or `android/keystore.properties`.
- Changing the package ID, WebView origin (`https://localhost`), or signing certificate breaks in-place Android updates and **orphans/wipes all user `localStorage` data**.

## Rule 2 — Synchronized Version Bumping
For EVERY new release:
1. Increment `versionCode` by **+1** in `android/app/build.gradle` (integer, strictly increasing: `1` → `2` → `3`...).
2. Bump `versionName` in `android/app/build.gradle` (e.g. `"1.0.0"` → `"1.0.1"`).
3. Update `APP_VERSION` in `src/config/release.ts` to the **exact same value** (e.g. `'1.0.1'`).
4. Keep `appVersionFooter` in `src/utils/locales/*.ts` consistent (`Rebill v{versionName}`) — note `SettingsScreen.tsx` also dynamically injects `APP_VERSION`.

## Rule 3 — Zero-Data-Loss Additive Migrations
- All changes to `localStorage` (`rebill_subscriptions_state_v1`) MUST be **100% backward-compatible, additive migrations** with safe defaults.
- **NEVER** wipe, clear, reset, or overwrite existing user `items`, `categories`, `paidRecords`, or `settings` during app startup or version upgrades.
- Never reintroduce a schema-tag reset path in `src/store/useAppStore.ts`.
- Any new optional field on `SubscriptionItem`, `Category`, `AppSettings`, or `AppState` must gracefully default when missing in older saved states.

## Rule 4 — Always Ship a Signed Release APK
- **ALWAYS** build a **signed Release APK** using `gradlew.bat assembleRelease` (or `npm run release:apk`).
- **NEVER** ship a Debug APK (`app-debug.apk`) or unsigned APK (`app-release-unsigned.apk`).
- Always export the signed APK to:
  `release-apk\Rema-v{versionName}.apk`
- Verify the APK signature with `apksigner.bat verify --print-certs` before reporting completion.

## Rule 5 — Languages, Audio Assets & Secret Protection
- Keep all **10 languages** (`ar`, `en`, `es`, `fr`, `de`, `tr`, `hi`, `id`, `zh`, `ja`) in `src/utils/locales/` **100% synced** whenever adding or changing UI strings (all keys in `types.ts` must exist in every locale).
- Preserve all untouched `.ogg` audio files in `public/sounds/` and `android/app/src/main/res/raw/` — never re-encode, rename, or delete them.
- **NEVER** commit `android/release.keystore`, `android/keystore.properties`, `*.jks`, `*.keystore`, `*.p12`, or `release-apk/` to Git. Verify `.gitignore` still excludes them.

## Rule 6 — Ready-to-Paste Release Notes
After every successful release build, ALWAYS provide:
1. Full Windows path to `release-apk\Rema-v{versionName}.apk`.
2. Short, clear release notes in **both Arabic and English**, formatted ready to paste directly into **GitHub Releases** (Tag `v{versionName}`).

---

## Quick Verification Checklist Before Finishing Any Release
- [ ] `versionCode` incremented +1 and `versionName === APP_VERSION`
- [ ] `npm run release:apk` succeeded with 0 TypeScript/build errors
- [ ] `apksigner.bat verify` confirmed valid release signature
- [ ] `release-apk\Rema-v{versionName}.apk` exists and is non-empty
- [ ] All 10 locale files match `TranslationDict` with no missing keys
- [ ] No `.ogg` files altered and no signing secrets staged in Git

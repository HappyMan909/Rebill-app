<div align="center">

<img src="public/icon-192.png" alt="Rebill app icon" width="96" height="96" style="border-radius: 22px;" />

# Rebill — Subscriptions, Bills & Installments Manager

**A tactile, privacy-first Android app for tracking recurring subscriptions, bills, and installment plans — 100% offline with zero bank linking and zero tracking.**

<p>
  <a href="https://github.com/HappyMan909/Rebill-app/releases/latest">
    <img src="https://img.shields.io/github/v/release/HappyMan909/Rebill-app?style=for-the-badge&color=132B12&labelColor=C6ECC2&label=Latest%20Release" alt="Latest Release" />
  </a>
  <img src="https://img.shields.io/badge/Platform-Android-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Platform Android" />
  <img src="https://img.shields.io/badge/Languages-10%20(RTL%2FLTR)-3E5CE8?style=for-the-badge" alt="10 Languages" />
  <img src="https://img.shields.io/badge/Offline-100%25-141413?style=for-the-badge" alt="100% Offline" />
  <img src="https://img.shields.io/badge/Privacy-First-B84744?style=for-the-badge" alt="Privacy-First" />
</p>

<p>
  <a href="https://github.com/HappyMan909/Rebill-app/releases/latest">
    <img src="https://img.shields.io/badge/Download%20Latest%20APK-Android%20(Signed%20Release)-141413?style=for-the-badge&logo=android&logoColor=C6ECC2" alt="Download Latest APK" />
  </a>
</p>

</div>

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/home-light.png" alt="Home and Spiral Calendar in Light Mode" width="18%" />
  &nbsp;
  <img src="docs/screenshots/home-dark.png" alt="Home and Spiral Calendar in Dark Mode" width="18%" />
  &nbsp;
  <img src="docs/screenshots/categories.png" alt="Categories Grid" width="18%" />
  &nbsp;
  <img src="docs/screenshots/insights.png" alt="Spending Insights Bento Grid" width="18%" />
  &nbsp;
  <img src="docs/screenshots/add-sheet.png" alt="Add Subscription Sheet with Offline Brand Search" width="18%" />
</p>

<p align="center">
  <sub>Light Calendar · Dark Calendar · Categories · Insights · Add Sheet &amp; Brand Search</sub>
</p>

---

## Why Rebill?

Most subscription trackers want your bank credentials, cloud accounts, or monthly fees. **Rebill** keeps everything fast, calm, and strictly on your device.

### Key Features

- **Tactile Spiral Calendar** — See every renewal plotted on an interactive monthly desk calendar with one-tap paid toggling, remaining balance hero, and cycle filters (`All`, `Monthly`, `Yearly`).
- **109 Offline Brand Logos** — Instant autocomplete search with bundled high-contrast logos for streaming, gaming, cloud, telecom, and installment services — no network required.
- **10 Languages with Full RTL / LTR Support** — English, العربية, Español, Français, Deutsch, Türkçe, हिन्दी, Bahasa Indonesia, 中文, and 日本語.
- **40 Supported Currencies** — Multi-currency tracking with automatic conversion into your primary currency and customizable exchange rates.
- **5 Native Android Home Screen Widgets** — Remaining Compact (`2×1`), Next Up Spotlight (`2×2`), Upcoming List (`4×2`), Insights Bento (`4×2`), and All-in-One Dashboard (`4×3`), with theme, opacity, and privacy masking (`•••`).
- **Custom Offline Sound Identity & Local Reminders** — Choose from 10 bundled notification tones per channel (`General`, `Upcoming`, `Due`) and set exact reminder lead days per subscription.
- **Print-Ready A4 PDF Reports** — Generate clean weekly, monthly, yearly, or custom-range PDF summaries and share directly via the native Android Share Sheet.
- **Native JSON Backup & Restore** — Export and restore full backups safely on Android using native file sharing — zero cloud lock-in.
- **Built-in Update Checker** — Automatically and manually checks GitHub Releases inside **Settings** so you can install newer signed builds right over the existing app with **zero data loss**.
- **Light / Dark / System + 5 Accent Themes** — Classic Mint, Ocean, Sage, Terracotta, and Monochrome presets.
- **100% Offline & Zero Tracking** — No accounts, no analytics SDKs, no ads, and no bank linking. Your data lives exclusively in local storage on your phone.

---

## How to Install on Android

1. Open the [Releases page](https://github.com/HappyMan909/Rebill-app/releases/latest) and download **`Rebill-v1.0.0.apk`** (or the latest version).
2. Tap the downloaded APK on your phone (allow *Install unknown apps* if Android prompts you for your browser/file manager).
3. Tap **Install** and launch **Rebill** — future updates install right over your existing app without losing any data.

---

## Built With

- **UI & State:** React 19, TypeScript, Tailwind CSS, Lucide Icons
- **Mobile Runtime:** Capacitor 6 (Android, Kotlin native widgets & audio bridge)
- **Native Plugins:** App, Filesystem, Haptics, Local Notifications, Share, Splash Screen, Status Bar
- **Reports:** jsPDF & html2canvas
- **Build Tooling:** Vite 8, Gradle (Android SDK 35)

---

## Building from Source

```bash
npm install
npm run build
npx cap sync android
```

To build a signed release APK on Windows (requires `android/release.keystore` and `android/keystore.properties`, which are strictly gitignored):

```bash
npm run release:apk
```

See [`AGENTS.md`](AGENTS.md) for mandatory release, signing, localization, and migration rules, and [`RELEASE_GUIDE.md`](RELEASE_GUIDE.md) for publishing instructions.

---

## License

Released under the [MIT License](LICENSE).

<div align="center">
  <sub>Made for calm, private subscription tracking.</sub>
</div>

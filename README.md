<div align="center">

<img src="public/icon-192.png" alt="Rebill App Icon" width="88" height="88" style="border-radius: 20px;" />

# Rebill

### Privacy-First Subscriptions, Bills & Installments Manager for Android

**Know every renewal, card balance, and installment plan at a glance — 100% offline, zero accounts, zero bank linking, and crafted for True-Black AMOLED displays.**

<p>
  <a href="https://github.com/HappyMan909/Rebill-app/releases/tag/v1.1.0">
    <img src="https://img.shields.io/badge/Release-v1.1.0-10B981?style=for-the-badge&labelColor=111111" alt="Release v1.1.0" />
  </a>
  <a href="https://github.com/HappyMan909/Rebill-app/releases/latest">
    <img src="https://img.shields.io/badge/Android-Signed%20APK-3DDC84?style=for-the-badge&logo=android&logoColor=white&labelColor=111111" alt="Android Signed APK" />
  </a>
  <img src="https://img.shields.io/badge/100%25-Offline--First-14B8A6?style=for-the-badge&labelColor=111111" alt="100% Offline-First" />
  <img src="https://img.shields.io/badge/10%20Languages-LTR%20%26%20RTL-3B82F6?style=for-the-badge&labelColor=111111" alt="10 Languages LTR & RTL" />
  <img src="https://img.shields.io/badge/Theme-True--Black%20AMOLED-000000?style=for-the-badge&labelColor=242424" alt="True-Black AMOLED" />
</p>

<p>
  <a href="https://github.com/HappyMan909/Rebill-app/releases/tag/v1.1.0">
    <img src="https://img.shields.io/badge/Download%20Latest%20APK%20(v1.1.0)-Direct%20Release-10B981?style=for-the-badge&logo=android&logoColor=white" alt="Download Latest APK v1.1.0" />
  </a>
</p>

<br />

<img src="docs/screenshots/hero-banner.png" alt="Rebill v1.1.0 Hero Showcase — Spiral Calendar, True-Black AMOLED Analytics, and 5 Native Android Bento Widgets" width="100%" />

</div>

---

## Visual Showcase

<p align="center">
  <img src="docs/screenshots/01-analytics-amoled.png" alt="True-Black AMOLED Analytics & Payment Methods Breakdown" width="48.5%" />
  &nbsp;
  <img src="docs/screenshots/02-widgets-bento.png" alt="5 Native Android Bento Widgets in AMOLED and Light Modes" width="48.5%" />
</p>

<p align="center">
  <img src="docs/screenshots/03-calendar-schedule.png" alt="Visual Bill Calendar with Current Month Indicator and Day Breakdown" width="48.5%" />
  &nbsp;
  <img src="docs/screenshots/04-categories-currency.png" alt="Multi-Currency Auto-Conversion and Harmonized Smart Categories" width="48.5%" />
</p>

<p align="center">
  <img src="docs/screenshots/05-light-mode-security.png" alt="Crisp Light Mode and Native Biometric & 4-Digit PIN App Lock" width="98%" />
</p>

---

## What's New in v1.1.0

- **True-Black AMOLED & Crisp Light Redesign** — Pure `#000000` AMOLED dark surfaces paired with elevated `#111111` Bento cards, `#F6F7F8` daylight mode, and a calibrated 7-core semantic color system.
- **5 Native Android Bento Widgets** — Rebuilt Kotlin `AppWidgetProvider` suite (**Next Bill Countdown** `2×2`, **Monthly Pulse** `2×2`, **Upcoming Agenda** `4×2`, **Categories Breakdown** `4×2`, and **Installments Progress** `4×2`) supporting AMOLED Dark & Crisp Light themes, opacity presets, privacy masking (`•••`), live in-app previews, and automatic LTR/RTL mirroring.
- **Payment Methods Tracking** — Link every bill or subscription to a specific card or wallet (Visa/Mastercard, Debit, Travel Card, Apple Pay, PayPal, or custom cards) and view exact card-by-card funding totals under **Due by Payment Method**.
- **Multi-Currency Auto-Conversion** — Track subscriptions across **40 currencies** with automatic conversion into your base currency, dual-currency display, optional live exchange-rate sync, and manual overrides.
- **Biometric & 4-Digit PIN App Lock** — Optional offline security powered by native Android `BiometricPrompt` and salted SHA-256 PIN hashing with configurable auto-lock delays (`Immediately`, `1 min`, `5 min`).
- **Overhauled A4 PDF Statements** — Print-ready weekly, monthly, yearly, or custom-range PDF reports with payment-method summaries, installment progress, native Android sharing, and full multi-language/RTL typography support.
- **Expanded Icons, Open Emoji Picker & Category Ordering** — 30 curated icons, 14 harmonious category colors, custom emoji keyboard support, and quick category reordering.
- **120fps Micro-Interactions & Settings-Aware Haptics** — GPU-composited (`transform`, `opacity`, `clip-path`) transitions, smooth tabular numeric animations, tactile press feedback, checkmark reveals, and full `prefers-reduced-motion` support.

---

## Core Capabilities

| Capability | Highlights |
|---|---|
| **Visual Bill Calendar** | Tactile monthly spiral calendar with Current Month indicator, quick month/year jumper, expandable day breakdown cards, one-tap paid marking, and smart sorting (`Date`, `Amount`, `Name`, `Category`, `Cycle`). |
| **Every Billing Model** | Supports **Monthly**, **Quarterly**, **Semi-Annual**, **Yearly**, **Installment Plans** (Klarna, Affirm, BNPL with remaining-balance progress), and **Prepaid Passes** (paid upfront with expiry countdowns). |
| **109 Offline Brand Logos** | Instant search across 109 bundled logos for cloud, AI, developer tools, productivity, gaming, and BNPL services, plus domain favicon lookup and custom emoji badges. |
| **10 Languages (LTR & RTL)** | English, Arabic (full native RTL), Spanish, French, German, Turkish, Hindi, Indonesian, Chinese, and Japanese — with consistent tabular numerals (`0–9`). |
| **Offline Sound Identity** | 10 bundled `.ogg` tones configurable per in-app event and per Android notification channel (`General`, `Upcoming`, `Due`) without interrupting background audio. |
| **Backup & Seamless Updates** | Local JSON backup/restore via the native Android Share Sheet and built-in GitHub Releases update checking. Signed APK updates install directly over previous releases with **zero data loss**. |

---

## Privacy & Offline-First Guarantee

Rebill is designed so your financial schedule belongs strictly to you:

- **No accounts or sign-in** required.
- **No bank linking** or third-party financial APIs.
- **No telemetry, analytics SDKs, or ads.**
- All subscriptions, payment cards, categories, and paid history stay locally on your device. Network access is only used when you explicitly trigger an exchange-rate refresh or check GitHub Releases.

---

## Install or Upgrade on Android

1. Go to the **[v1.1.0 Release page](https://github.com/HappyMan909/Rebill-app/releases/tag/v1.1.0)** and download **`Rebill-v1.1.0.apk`**.
2. Open the APK on your Android device (allow *Install unknown apps* if prompted).
3. Tap **Install** — or **Update** if upgrading from `v1.0.x`. All existing subscriptions, categories, and payment history are preserved automatically.

---

## Tech Stack

- **UI & Architecture:** React 19, TypeScript, Tailwind CSS 3, Lucide Icons, Vite 8
- **Android & Native Layer:** Capacitor 6, Kotlin (5 Bento `AppWidgetProvider` widgets, `AudioBridgePlugin`, `BiometricBridgePlugin`), Android SDK 35
- **Native Plugins:** `@capacitor/app`, `filesystem`, `haptics`, `local-notifications`, `share`, `splash-screen`, `status-bar`, `androidx.biometric`
- **Reporting:** jsPDF & html2canvas

---

## Building from Source

```bash
npm install
npm run build
npx cap sync android
```

To build a signed release APK on Windows (requires gitignored `android/release.keystore` and `android/keystore.properties`):

```bash
npm run release:apk
```

See [`AGENTS.md`](AGENTS.md) for release, signing, localization, and additive migration guidelines.

---

## License

Released under the [MIT License](LICENSE).

<div align="center">
  <sub>Calm, private, offline-first subscription tracking for Android.</sub>
</div>

<div align="center">

<img src="public/icon-192.png" alt="Rebill app icon" width="96" height="96" style="border-radius: 22px;" />

# Rebill

### Tactile, Privacy-First Subscriptions, Bills & Installments Manager for Android

**Track every recurring subscription, prepaid pass, and installment plan in one calm, 100% offline Android app — zero accounts, zero bank linking, zero tracking.**

<p>
  <a href="https://github.com/HappyMan909/Rebill-app/releases/tag/v1.1.0">
    <img src="https://img.shields.io/badge/Version-v1.1.0-10B981?style=for-the-badge&labelColor=111111" alt="Version v1.1.0" />
  </a>
  <a href="https://github.com/HappyMan909/Rebill-app/releases/latest">
    <img src="https://img.shields.io/badge/Android-Signed%20APK-3DDC84?style=for-the-badge&logo=android&logoColor=white&labelColor=111111" alt="Android Signed APK" />
  </a>
  <img src="https://img.shields.io/badge/Languages-10%20(RTL%2FLTR)-3B82F6?style=for-the-badge&labelColor=111111" alt="10 Languages RTL/LTR" />
  <img src="https://img.shields.io/badge/Offline--First-100%25%20Local-14B8A6?style=for-the-badge&labelColor=111111" alt="100% Offline-First" />
  <img src="https://img.shields.io/badge/Theme-True--Black%20AMOLED-000000?style=for-the-badge&labelColor=242424" alt="True-Black AMOLED" />
</p>

<p>
  <a href="https://github.com/HappyMan909/Rebill-app/releases/latest">
    <img src="https://img.shields.io/badge/Download%20Rebill%20v1.1.0%20APK-Latest%20Release-10B981?style=for-the-badge&logo=android&logoColor=white" alt="Download Rebill v1.1.0 APK" />
  </a>
</p>

</div>

---

## Visual Showcase

<p align="center">
  <img src="docs/screenshots/analytics-dark.png" alt="Rebill Analytics in True-Black AMOLED Dark Mode with Payment Methods Breakdown" width="31%" />
  &nbsp;
  <img src="docs/screenshots/analytics-light.png" alt="Rebill Analytics in Crisp Light Mode" width="31%" />
  &nbsp;
  <img src="docs/screenshots/calendar-dark.png" alt="Rebill Tactile Spiral Calendar in AMOLED Dark Mode" width="31%" />
</p>
<p align="center">
  <sub><strong>Analytics (True-Black AMOLED)</strong> · <strong>Analytics (Crisp Light)</strong> · <strong>Spiral Calendar &amp; Day Breakdown</strong></sub>
</p>

<p align="center">
  <img src="docs/screenshots/categories-dark.png" alt="Rebill Categories and Multi-Currency Auto-Conversion in AMOLED Dark Mode" width="31%" />
  &nbsp;
  <img src="docs/screenshots/widgets-showcase.png" alt="5 Native Android Bento Widgets in True-Black AMOLED and Crisp Light Modes" width="31%" />
  &nbsp;
  <img src="docs/screenshots/security-lock-dark.png" alt="Rebill AMOLED Biometric and 4-Digit PIN App Lock Screen" width="31%" />
</p>
<p align="center">
  <sub><strong>Categories &amp; Multi-Currency</strong> · <strong>5 Native Android Bento Widgets</strong> · <strong>Biometric &amp; PIN App Lock</strong></sub>
</p>

---

## What's New in v1.1.0

- **True-Black AMOLED & Crisp Light Redesign** — Rebuilt surfaces (`#000000` AMOLED canvas, `#111111` elevated cards, `#F6F7F8` crisp light canvas) with a harmonized 7-core semantic color palette and calibrated contrast.
- **5 Native Android Bento Widgets** — Redesigned Kotlin `AppWidgetProvider` suite (**Next Bill Countdown** `2×2`, **Monthly Pulse** `2×2`, **Upcoming Agenda** `4×2`, **Categories Breakdown** `4×2`, and **Installments Progress** `4×2`) with AMOLED Dark & Light themes, opacity presets, privacy masking (`•••`), live in-app preview, and full RTL/LTR layout mirroring.
- **Payment Methods Tracking** — Assign cards and wallets (Mada, Travel Card, Apple Pay, STC Pay, Visa/Mastercard, or custom cards) to every subscription and see the exact amount needed per card in Analytics (**Due by Payment Method**).
- **Multi-Currency Auto-Conversion** — Track subscriptions in any of **40 currencies** with automatic conversion to your main currency, dual-currency display, optional live online FX sync, and manual rate overrides.
- **Biometric & 4-Digit PIN App Lock** — Optional offline privacy lock powered by native Android `BiometricPrompt` and salted SHA-256 PIN hashing with configurable auto-lock delay (`Immediately`, `1 min`, `5 min`).
- **Overhauled Arabic/RTL & Multi-Language PDF Reports** — Clean print-ready A4 statements with crisp Arabic shaping, payment-method totals, installment summaries, and native Android sharing.
- **Expanded Icons, Open Emoji Picker & Category Ordering** — 30 curated icons, 14 harmonious category colors, custom emoji keyboard input, and one-tap category reordering.
- **120fps Micro-Interactions & Settings-Aware Haptics** — GPU-composited (`transform`, `opacity`, `clip-path`) transitions, RTL-aware directional navigation, tactile `scale(0.97)` feedback, smooth checkmark reveals, tabular numeric transitions, and full `prefers-reduced-motion` compliance.

---

## Key Features

| Area | Capabilities |
|---|---|
| **Tactile Spiral Calendar** | Monthly desk-calendar layout with current-month badge, quick month/year jumper, expandable day breakdown card, one-tap paid toggle, and smart sorting (`Date`, `Amount`, `Name`, `Category`, `Cycle`). |
| **Flexible Billing Lifecycles** | Supports **Monthly**, **Quarterly**, **Semi-Annual**, **Yearly**, **Installment Plans** (Tabby, Tamara, BNPL with automatic remaining-balance tracking), and **Prepaid Passes** (paid upfront with expiration countdowns). |
| **109 Offline Brand Logos** | Instant bilingual search across 109 bundled logos with automatic domain favicon fallback and custom emoji badges. |
| **10 Languages (Full RTL/LTR)** | English, العربية, Español, Français, Deutsch, Türkçe, हिन्दी, Bahasa Indonesia, 中文, and 日本語 — with Western tabular numerals (`0–9`) throughout. |
| **Custom Offline Sound Identity** | 10 untouched bundled `.ogg` tones assignable per internal action and per Android notification channel (`General`, `Upcoming`, `Due`) without stealing media audio focus. |
| **Backup & Seamless Updates** | Native JSON backup/restore via Android Share Sheet plus built-in GitHub Releases update checking. Signed updates install directly over previous versions with **zero data loss**. |

---

## Privacy & Offline-First Guarantee

Rebill is built around local-first ownership:
- **No accounts or sign-in** required.
- **No bank linking** or third-party financial aggregators.
- **No analytics SDKs, telemetry, or ads.**
- All subscriptions, payment methods, categories, and settings remain strictly in local storage on your device (with optional one-tap online exchange-rate refresh and manual GitHub Release checks only when you choose).

---

## Install or Upgrade on Android

1. Open the [Latest Release](https://github.com/HappyMan909/Rebill-app/releases/latest) and download **`Rebill-v1.1.0.apk`**.
2. Tap the APK on your Android device (enable *Install unknown apps* if prompted).
3. Tap **Install** (or **Update** if upgrading from `v1.0.x` — all existing subscriptions, categories, and paid history are preserved automatically).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS 3, Lucide Icons, Vite 8
- **Mobile & Native Android:** Capacitor 6, Kotlin (5 Bento `AppWidgetProvider` widgets, `AudioBridgePlugin`, `BiometricBridgePlugin`), Android SDK 35
- **Native Capabilities:** `@capacitor/app`, `filesystem`, `haptics`, `local-notifications`, `share`, `splash-screen`, `status-bar`, `androidx.biometric`
- **Reports:** jsPDF + html2canvas

---

## Building from Source

```bash
npm install
npm run build
npx cap sync android
```

Build a signed release APK on Windows (requires gitignored `android/release.keystore` and `android/keystore.properties`):

```bash
npm run release:apk
```

See [`AGENTS.md`](AGENTS.md) for release, signing, localization, and additive migration rules, and [`RELEASE_GUIDE.md`](RELEASE_GUIDE.md) for publishing instructions.

---

## License

Released under the [MIT License](LICENSE).

<div align="center">
  <sub>Calm, private, offline-first subscription tracking for Android.</sub>
</div>

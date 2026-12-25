# Master Blueprint & Engineering Report — Rebill (Rema Subscriptions)

> **Purpose:** Self-contained specification and engineering post-mortem generated directly from the verified production codebase at `C:\Users\SBawa\.gemini\antigravity\scratch\rema-subscriptions`. Designed so an AI coding agent (**OpenAI Codex**) can rebuild the entire application **independently from scratch** in a brand-new empty directory without touching or reading this repo.

---

## Project Identity & Tech Stack

| Field | Value |
|---|---|
| **Display Name** | `Rebill` |
| **Package Name / `appId`** | `com.rema.subscriptions` |
| **Version** | `versionCode 1`, `versionName "1.0"` (debug APK: `7,049,681` bytes) |
| **Frontend Stack** | React `19.3.1`, TypeScript `~7.1.2`, Vite `8.4.5`, Tailwind CSS `3.4.19` + `@tailwindcss/forms` `0.5.11` |
| **Icons** | `lucide-react` `1.96.0` (crisp inline SVGs, uniform `strokeWidth={2}` — NO icon fonts) |
| **PDF Export** | `jspdf` `4.2.1` + `html2canvas` `1.4.1` |
| **Mobile Runtime** | Capacitor `6.2.4` (`@capacitor/android`, `app`, `filesystem`, `haptics`, `local-notifications`, `share`, `splash-screen`, `status-bar`) |
| **Native Android** | Kotlin `1.9.22`, Java 17, AGP `8.2.1`, Gradle `8.2.1`, `minSdkVersion 22`, `compileSdkVersion 35`, `targetSdkVersion 35` |
| **Storage** | 100% offline local-first (`localStorage` key `rebill_subscriptions_state_v1`, backup sound prefs `rebill_sound_prefs_v1`, Android `SharedPreferences` `rema_widget_prefs`) |
| **Linter** | `oxlint` `1.98.0` |
| **Supported Languages** | 10 (`en`, `ar`, `es`, `fr`, `de`, `tr`, `hi`, `id`, `zh`, `ja`) — 285 strictly typed keys per locale |
| **Supported Currencies** | 40 ISO currencies with USD-pivot conversion |
| **Offline Brand Logos** | 109 bundled PNGs in `public/brands/` |
| **Offline Audio Assets** | 10 untouched `.ogg` files in both `public/sounds/` and `android/app/src/main/res/raw/` |
| **Native Android Widgets** | 5 customizable `AppWidgetProvider` widgets (`2×1`, `2×2`, `4×2`, `4×2`, `4×3`) |

---

## 1. Product Vision & Complete Feature Specification

**Rebill** is a calm, tactile, offline-first, privacy-respecting mobile manager for recurring **subscriptions**, **bills**, and **payment plans / installments** (BNPL such as Tabby, Tamara, Mispay, Madfu). Zero account creation, zero bank linking, zero cloud dependency. All user data stays locally on the device.

### 1.1 Fresh-Start Behavior & Empty States
- **Starts completely empty:** Fresh install initializes `items: []`, `paidRecords: {}`, `onboardingCompleted: false`, `language: 'en'`, `currency: 'SAR'`, `theme: 'light'`, `accentPreset: 'classic'`, `defaultTab: 'calendar'`, `notificationTime: '10:00'`, and `usdToSarRate: 3.75`.
- **4 Default Categories (0 items each on fresh start):**
  1. `gaming` — `Gaming` / `الألعاب` (`color: 'royal'`, icon: `sports_esports` → Lucide `Gamepad2`, `isDefault: true`)
  2. `streaming` — `Streaming & Media` / `المشاهدة والترفيه` (`color: 'butter'`, icon: `play_circle` → Lucide `PlayCircle`, `isDefault: true`)
  3. `debts` — `Payments & Installments` / `المدفوعات والأقساط` (`color: 'coral'`, icon: `credit_score` → Lucide `CreditCard`, `isDefault: true`) — *intentionally softer terminology than "Debts"*
  4. `apps` — `Apps & Cloud` / `التطبيقات والسحابة` (`color: 'mint'`, icon: `cloud_done` → Lucide `Cloud`, `isDefault: true`)
- **Schema guard / one-time clean wipe:** Uses `CLEAN_START_VERSION = 6` and `CLEAN_START_SCHEMA_TAG = 'CLEAN_START_V2'`. Any prior state lacking this tag/version is wiped back to empty `items: []` and `paidRecords: {}` with `onboardingCompleted: false` (preserving user language/theme/sound/widget preferences) and sets a one-time flag (`rebill_pending_notif_wipe_v2`) to cancel all leftover pending native notifications on mount.
- **Zero `NaN` / division-by-zero across all empty states:**
  - **Home & Calendar:** Hero displays `0.00 SAR` cleanly; calendar renders with no badges; Upcoming section displays a warm minimalist empty card (`emptySubscriptionsTitle`, `emptySubscriptionsDesc`, and a quick `+` CTA button calling `openAddSheet()`).
  - **Categories:** Each category card displays `0` items and `0.00`; list below displays `noItemsInCategory` + quick add button for that category.
  - **Insights:** Displays an inviting empty-state banner (`emptyInsightsHint`); KPI cards read `0.00`; 6-month chart renders subtle flat baseline bars (`8%` height) instead of fake data bars.
  - **PDF Modal:** Displays a subtle `emptyPdfHint` note while still generating a valid empty summary PDF without crashing.
  - **5 Android Widgets:** Display `0.00` and localized `"No upcoming subscriptions"` / `"لا توجد اشتراكات قادمة"` instead of blank or broken rows.
  - **Audio:** `monthCompleted` (`bill_05_ease.ogg`) **never** fires when total current-month obligations equals `0`.

### 1.2 4-Slide English-First Onboarding (`OnboardingScreen.tsx`)
- Full-screen swipeable flow (`SLIDE_COUNT = 4`, supports touch swipe respecting RTL/LTR direction) with top-bar logo + `Skip` button, animated dot progress indicators, and circular `Back` + pill `Continue` / `Get Started` CTAs.
- **Slide 0 — Language Picker:** App icon, welcome badge, 2-column grid of all 10 languages showing **native script + English name** (e.g., `العربية / Arabic`, `日本語 / Japanese`, `Türkçe / Turkish`). Selecting ANY language **immediately** updates app state, sets `document.documentElement.lang` & `dir`, and re-renders ALL 4 onboarding slides, badges, buttons, and sample copy in that chosen language with zero English fallback.
- **Slide 1 — Interactive Spiral Calendar Preview:** Mini spiral-bound calendar card showing offline brand logos (`netflix`, `shahid`, `playstation`, `tabby`, `thmanyah`) and localized month/price (`formatMoney(148, 'SAR', lang, 0)`).
- **Slide 2 — Smart Categories & Clear Insights Preview:** Bento mini-cards showing True Monthly Cost (`formatMoney(485, 'SAR', lang)`), split progress bar, Gaming (`PS+, Xbox`), and Payments & Installments (`Tabby, Tamara`).
- **Slide 3 — Native Phone Alerts & Permission Request:** Realistic notification preview card + interactive button calling `requestNotificationPermission({ language: lang })` showing granted/pending state.

### 1.3 Home & Tactile Spiral-Bound Calendar (`HomeCalendarScreen.tsx`)
- **3-Column Centered Header:** Quick theme toggle button (start side) + conditional `Today` pill when browsing another month, centered title (`t.appTitle`), filter toggle button (end side).
- **Expandable Filter Strip:** Toggle `Hide paid` / `Show paid` and sort mode (`By date` / `By amount`).
- **Hero Metric Block:** Large tabular `Remaining this month` amount, context-aware subtitle (`All obligations settled this month`, `Monthly plans remaining`, `Yearly renewals left this month`, or `Remaining this month`), paid badge (`paidCount/totalCount paid of totalMonthAmount`) when `paidCount > 0`.
- **Cycle Filter Segmented Pill:** `All` | `Monthly` | `Yearly`.
- **Tactile Spiral-Bound Calendar Card:**
  - 10 realistic metallic CSS spiral rings along the top edge.
  - Month/Year header with inline **Month & Year Quick-Jumper** (year `‹/›` + 4×3 month grid) and prev/next month arrows (RTL-mirrored).
  - Dynamic weekday headers honoring `weekStartsOnSunday` (default `true` for Arabic, `false` otherwise).
  - Full month grid (padded with muted previous/next-month overflow days). Days with active renewals show the primary item's `BrandLogo`, optional `+N` count badge (when multiple renewals fall on the same day), checkmark badge (when all paid), day-number pill, and opacity dim when settled. Today gets a highlighted ring/pill.
  - **Click-to-open Elevated Day Popover:** Displays selected day's formatted date, summed total, close button, and rows for each item (logo, name, notes icon, payment method tag, converted + original amount if foreign currency, 1-tap Mark Paid circular button, expandable notes line).
- **Upcoming Section:** Sorted list (`By date` puts unpaid before paid ordered by `daysUntil`; `By amount` sorts descending by converted amount). Each row shows logo, name, cycle pill (`Monthly` / `Yearly` / `Installment`), formatted due date with weekday, payment method chip, optional notes expand button, converted amount (plus muted original currency amount if different), and 1-tap `Mark paid` / `Paid` pill.
- **Collapsible Paused Section (`PausedSection.tsx`):** Rendered below Upcoming only when paused items exist; displays count badge, grayscale brand logos, cycle/amount, and 1-tap `Resume` button.

### 1.4 Vertical 2-Column Categories Screen (`CategoriesShelfScreen.tsx`)
- Header with title, `New` category button (`create_new_folder`), and collapsible live search toggle (searches name, website, notes across active + paused items).
- **Vertical 2-Column Tactile Grid** (explicitly NOT a cramped horizontal carousel): Pastel-filled cards (`min-h-[148px]`) displaying category name (2-line clamp), item count, icon, overlapping circular brand logo stack (up to 3 + `+N` overflow badge), and `Monthly total`. Active card shows a strong outer selection ring.
- **Active Category Items List:** Header with category name, item count, and quick `+` button. Rows include installment progress pill (`Payment X of Y`) and mini progress bar for `debt` items, notes toggle, currency conversion hint, and 1-tap Mark Paid pill.
- **Create Category Modal:** Simplified **single universal Category Name field** (`categoryNameLabel` / `categoryNamePlaceholder`), 6 color swatch circles, 12-icon grid (`grid-cols-6`), and primary submit button.
- Includes collapsible `PausedSection` below.

### 1.5 6-Section Insights Screen (`SpendingInsightsScreen.tsx`)
- Header with `Insights` title, dark pill `PDF` export button, and interactive Month/Year selector popover.
- **6 Analytics Sections:**
  1. **True Monthly Cost Card (Mint):** Hero monthly equivalent (`monthly + yearly/12`), Yearly Projection subtitle, split bar (Monthly vs Amortized Yearly), and optional **Monthly Budget Target** progress bar (turns coral when `> 100%`).
  2. **This Month Status Card (White/Dark Card):** Paid % + `paidCount/totalCount` pill, progress bar, and 2-column Paid / Remaining tiles.
  3. **2-Column Bento Row:**
     - *Yearly Plans (Sky):* Sum of active yearly subscriptions + plan count.
     - *Payments & Installments (Peach):* Remaining debt/installment balance, `% paid`, and progress bar (or `No installment plans tracked` when `debtCount === 0`).
  4. **Category Breakdown Card:** Shown when `categoryBreakdown.length > 0`; color-coded bars per category showing item count, monthly equivalent, and `%` share.
  5. **Top 3 Highest Subscriptions Card:** Ranked `#1`–`#3` by monthly equivalent; tapping any row opens the Edit sheet; yearly plans also show `<amount> / yr`.
  6. **Interactive 6-Month Spending Rhythm Bar Chart:** 6 vertical rounded pill bars ending at the selected month, `Avg` pill header, tap any bar to highlight it and inspect total spend for that month (`includingInstallments`). Uses flat `8%` baseline bars when total spend across all 6 months is `0`.

### 1.6 Add/Edit Bottom Sheet (`AddEditSheet.tsx`)
- Slide-up modal sheet (`max-h-[92vh]`, drag handle, backdrop blur).
- **Service Search & Logo Mode Toggle (`Auto logo` / `Custom badge`):**
  - `Auto logo`: Live search across 109 offline brands (matching English name, Arabic name with normalized tashkeel/hamza/taa-marbuta/yaa, domain, and bilingual keyword aliases). Horizontal chip suggestions with real brand PNG thumbnails. Entering a URL/domain automatically falls back to Google Favicon API (`https://www.google.com/s2/favicons?domain=<domain>&sz=128`), and if offline/failed, falls back to hashed-palette initials badge.
  - `Custom badge`: 16 emojis (`grid-cols-8`) + 7 background/text color presets.
- **Amount & Multi-Currency Selector:** Large tabular decimal input, 3 quick currency pills (main app currency + `USD` + `EUR` or currently selected item currency) + `More` button opening `CurrencyPickerModal` (searchable across all 40 currencies). Live `≈ <converted>` preview when item currency differs from app currency.
- **Billing Cycle Segmented Pill:** `Monthly` | `Yearly` | `Installment` (`debt`). Switching to `Installment` auto-selects the `debts` category if present.
- **Conditional Installment Plan Details Card (Peach):** `Total installments`, `Paid installments`, `Total plan amount`, `Paid so far` — changing installment counts automatically recalculates totals from the installment amount.
- **Category Chips:** Wrap pill selector across all categories.
- **Next Renewal Date Picker:** Styled row wrapping a native `<input type="date">` overlay.
- **Per-Subscription Notification Reminder Card:** Tactile ON/OFF switch, quick preset chips (`Same day`, `1 day`, `3 days`, `5 days`, `1 week`), and `-` / `+` stepper (`0`–`30` days).
- **Optional Payment Method:** Input + quick suggestion pills (`Apple Pay`, `Mada` / `مدى`, `Virtual Card` / `بطاقة رقمية`, `STC Pay`).
- **Optional Notes:** 2-row textarea.
- **Edit Mode Utilities:** `Marked paid this month` toggle button, `Pause` / `Resume` toggle button (with `pausedHint`), and 2-tap confirm `Delete` button.

### 1.7 Compact Collapsible Accordion Settings Screen (`SettingsScreen.tsx`)
- Clean minimal header (NO debug badges like `Rebill · 0`).
- **Always-Visible Top Card (Quick Controls):**
  - 3-way Theme segmented control (`Light` | `Dark` | `System`).
  - Expandable 10-language picker (`grid-cols-2`, native + English names).
  - Main Currency selector row opening `CurrencyPickerModal` (40 currencies).
- **5 Collapsible Accordion Cards** (all **collapsed by default** with live summary subtitles and rotating chevron icons):
  1. **Customization (`customization`):** 5 Accent style presets (`Classic`, `Ocean`, `Sage`, `Warm`, `Mono`), Default start screen (`Calendar` / `Categories` / `Insights`), optional Monthly budget target, Week starts on (`Sunday` / `Monday`), and bidi-safe Exchange rate (`USD → SAR` inside `<span dir="ltr">`).
  2. **Manage Categories (`categories`):** List of all categories with edit/delete (default categories cannot be deleted) + inline **single-field** Create/Edit Category form (6 colors, 12 icons).
  3. **Sounds & Notifications (`sounds` → `SoundsNotificationsCard.tsx`):** Daily reminder time picker, internal sounds ON/OFF switch, master relative volume slider (`0–100%`, step `5`), per-event sound pickers for 3 internal events + 3 external Android notification channels (all 10 `.ogg` sounds + `Silent / None`, instant preview play button on every row, Android system channel shortcut button), `Send Test Notification`, and `Restore Default Sounds`.
  4. **Widget Customization (`widgets` → `WidgetCustomizationCard.tsx`, visible on Android only):** Compact live visual preview card mirroring current theme/accent/opacity/privacy, Widget Theme (`Follow App` / `Light` / `Dark`), Opacity (`Solid` / `Soft` / `Translucent`), Privacy Mode toggle (`•••`), Category & Payment Tags toggle, and `Refresh Widgets Now` button.
  5. **Reports & Backup (`backup`):** Export PDF Report, Save JSON Backup (`rebill-backup-YYYY-MM-DD.json`), Restore JSON Backup (file input), Replay Welcome Tour, and single **Clear All Data** option with inline confirm/cancel (never repopulates fake/sample data).
- **Web-Only PWA Install Card:** Strictly hidden inside native Capacitor (`!isNative`).
- **Clean Footer:** `Rebill v1.0 · Private offline storage` (localized).

---

## 2. Exact Visual Design System & UI Tokens

Source of truth: `tailwind.config.js`, `src/index.css`, and `index.html`.

### 2.1 Color Tokens — Light Mode
| Token | Hex | Usage |
|---|---|---|
| `light-surface` / `light-background` | `#F7F7F5` | App canvas & light status/nav bar |
| `light-surface-container-lowest` | `#FFFFFF` | Cards, popovers, inputs, active segmented pill |
| `light-surface-container-low` | `#F2F2EF` | Nested tiles, subtle inputs, hover rows |
| `light-surface-container` | `#EBEBE7` | Segmented control tracks, progress tracks |
| `light-surface-container-high` | `#E3E3DE` | Elevated inner chips / spiral holes |
| `light-primary` | `#141413` | Primary CTAs, FAB `+`, active pills, selected day |
| `light-on-primary` | `#FFFFFF` | Text/icons on primary |
| `light-primary-container` | `#2A2A28` | Hover state for primary buttons |
| `light-on-surface` | `#181817` | Primary text |
| `light-on-surface-variant` | `#646460` | Secondary/muted text |
| `light-outline` | `#8A8A84` | Muted icons/dividers |
| `light-outline-variant` | `#E2E2DC` | Hairline borders |
| `mint` / `on-mint` | `#C6ECC2` / `#132B12` | Apps & Cloud card, True Monthly Cost, success pills |
| `sky` / `on-sky` | `#CBE3FF` / `#102845` | Yearly plans, notification/language icons |
| `peach` / `on-peach` | `#FCD7C2` / `#3D1C0B` | Payments & Installments, debt progress |
| `butter` / `on-butter` | `#FFF0A8` / `#362B04` | Streaming & Media card, paused hint |
| `royal` / `on-royal` | `#3E5CE8` / `#FFFFFF` | Gaming category card |
| `coral` / `on-coral` | `#B84744` / `#FFFFFF` | Destructive actions, overdue alerts, over-budget |
| `chart-bar` / `chart-bar-active` | `#7EAFF7` / `#2459B8` | 6-month Spending Rhythm bars |

### 2.2 Color Tokens — Dark Mode (`darkMode: 'class'`)
| Token | Hex | Usage |
|---|---|---|
| `dark-surface` | `#111110` | App canvas & dark status/nav bar |
| `dark-card` | `#1C1C1A` | Primary cards & modal surfaces |
| `dark-card-low` | `#242421` | Nested containers & inputs |
| `dark-card-high` | `#2E2E2A` | Active segmented pills, chips |
| `dark-nav` | `#1F1F1D` | Floating bottom nav surface |
| `dark-border` | `#2C2C29` | Hairline borders |
| `dark-on-surface` | `#F5F5F2` | Primary text |
| `dark-on-surface-variant` | `#9E9E97` | Secondary text |
| `dark-mint` / `dark-on-mint` | `#1A311E` / `#C6ECC2` | Mint surface/text |
| `dark-sky` / `dark-on-sky` | `#16273B` / `#CBE3FF` | Sky surface/text |
| `dark-peach` / `dark-on-peach` | `#362118` / `#FCD7C2` | Peach surface/text |
| `dark-butter` / `dark-on-butter` | `#332B10` / `#FFF0A8` | Butter surface/text |
| `dark-royal` / `dark-on-royal` | `#2C43B8` / `#F4F6FF` | Royal surface/text |
| `dark-coral` / `dark-on-coral` | `#8F3533` / `#FFF4F4` | Coral surface/text |

*Also note: in Dark Mode primary CTA buttons invert to `#F7F7F5` background with `#141413` text.*

### 2.3 All 5 Accent Style Presets (`html[data-accent="..."]` CSS Variables)
Used on `.accent-pill` (active bottom nav tab, check badges, success toasts, empty-state icons) and mirrored in Android widgets:

| Preset | Light Bg | Light Fg | Light Widget Progress | Dark Bg | Dark Fg | Dark Widget Progress |
|---|---|---|---|---|---|---|
| `classic` | `#C6ECC2` | `#132B12` | `#2E7D32` | `#1A311E` | `#C6ECC2` | `#8DD988` |
| `ocean` | `#CBE3FF` | `#102845` | `#2563EB` | `#162B45` | `#CBE3FF` | `#7BB6FF` |
| `sage` | `#D5E8D4` | `#1D3520` | `#3D7A47` | `#203324` | `#CDE3CC` | `#92C794` |
| `terracotta` | `#FCD7C2` | `#3D1C0B` | `#C25B28` | `#3C2217` | `#FCD7C2` | `#F5A67D` |
| `mono` | `#141413` | `#FFFFFF` | `#141413` | `#F5F5F2` | `#141413` | `#F5F5F2` |

### 2.4 Border Radii, Spacing, Shadows & Motion
- **Radii:** `sm: 8px`, `DEFAULT: 12px`, `md: 16px`, `lg: 20px`, `xl: 24px`, `2xl: 28px`, `full: 9999px`. Android widgets use `24dp` rounded corners.
- **Spacing Gutters:** `xs: 4px`, `sm: 8px`, `md: 12px`, `lg: 16px`, `xl: 20px`, `section: 24px`, `page-margin: 20px`.
- **Safe Area Utility Classes:** `.pt-safe-top` (`calc(1rem + env(safe-area-inset-top, 0px))`), `.pb-safe-nav` (`calc(6.75rem + env(safe-area-inset-bottom, 0px))`), `.bottom-safe-nav` (`calc(1rem + env(safe-area-inset-bottom, 0px))`).
- **Shadows:**
  - `rema-card`: `0 12px 32px -8px rgba(20, 20, 19, 0.07)` (dark: `0 14px 36px -8px rgba(0, 0, 0, 0.45)`)
  - `rema-popover`: `0 18px 40px -10px rgba(20, 20, 19, 0.14)` (dark: `0 20px 44px -10px rgba(0, 0, 0, 0.65)`)
  - `rema-nav`: `0 14px 36px -8px rgba(20, 20, 19, 0.14)` (dark: `0 16px 40px -8px rgba(0, 0, 0, 0.6)`)
- **Animations:** `sheetSlideUp` (`240ms cubic-bezier(0.2, 0, 0, 1)`), `backdropFadeIn` (`180ms ease-out`), `popoverEnter` (`200ms cubic-bezier(0.2, 0, 0, 1)`).

### 2.5 Typography & Numerals
- **Fonts (Google Fonts):** `IBM Plex Sans Arabic` (400, 500, 600, 700), `Plus Jakarta Sans` (500, 600, 700), `Instrument Sans` (400, 500, 600), `Red Hat Mono` (500).
- **Language Font Stack:**
  - Arabic (`html[lang="ar"] body`): `"IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif`
  - All other languages: `"Plus Jakarta Sans", "Instrument Sans", system-ui, sans-serif`
- **RTL Tracking Rule:** `html[dir="rtl"]` forces `letter-spacing: 0 !important` on all text classes so Arabic cursive glyphs never break apart.
- **Numerals:** Always Western digits `0–9` via `new Intl.NumberFormat('en-US', ...)` and `${locale}-u-nu-latn` for `Intl.DateTimeFormat`, paired with `.tabular-nums` (`font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1;`).
- **Type Scale (mobile):** `display-lg-mobile: 32/38px (700)`, `headline-lg-mobile: 24/30px (700)`, `headline-md: 22/28px (700)`, `headline-sm: 18/24px (700)`, `title-md: 15/20px (600)`, `body-md: 14/20px (500)`, `body-sm: 13/18px (400)`, `label-lg: 14/18px (600)`, `label-md: 12/16px (600)`, `label-sm: 12/14px (600)`.

### 2.6 Iconography & Floating Bottom Navigation
- **Icon Library:** `lucide-react` (`AppIcon.tsx` wrapper maps semantic names to Lucide components with uniform `strokeWidth={2}`, `shrink-0 block`, centered inside `inline-flex items-center justify-center` containers). **Do NOT use Material Symbols icon font.**
- **Floating Bottom Nav (`BottomNav.tsx`):**
  - Fixed pill centered horizontally: `w-[calc(100vw-24px)] max-w-[396px] rounded-full backdrop-blur-md px-2 py-1.5`.
  - Symmetric 5-slot CSS Grid: `grid grid-cols-[1fr_1fr_auto_1fr_1fr] items-center gap-1`.
  - Slots: `Calendar` (`Calendar`), `Categories` (`LayoutGrid`), center elevated **`+` FAB** (`w-12 h-12 rounded-full bg-light-primary text-white dark:bg-[#F7F7F5] dark:text-[#141413]` with `Plus size={24} strokeWidth={2.4}`), `Insights` (`BarChart3`), `Settings` (`Settings`). Active tab uses `.accent-pill`.

---

## 3. Native Android Capabilities (Capacitor + Kotlin)

Both custom Capacitor plugins are registered inside `MainActivity.java` via `registerPlugin(AudioBridgePlugin.class)` and `registerPlugin(WidgetBridgePlugin.class)`.

### 3.1 Offline Sound Identity System (`audioManager.ts` + `AudioBridgePlugin.kt`)
All 10 original `.ogg` files are bundled **untouched** (zero re-encoding, zero compression, SHA-256 identical) in `public/sounds/` (for Web/PWA + `sw.js` offline cache) and `android/app/src/main/res/raw/` (for native playback + notification channels).

| File | Default Role | Type | Default Volume / Channel ID |
|---|---|---|---|
| `bill_01_balance.ogg` | General notifications, monthly reports & summaries | External Channel | `rebill_ch_general_bill_01_balance` (`IMPORTANCE_DEFAULT`) |
| `bill_02_twin.ogg` | Selectable option | Library | — |
| `bill_03_lift.ogg` | Upcoming due-date reminders (`daysBefore > 0`) | External Channel | `rebill_ch_upcoming_bill_03_lift` (`IMPORTANCE_HIGH`) |
| `bill_04_clarity.ogg` | Selectable option | Library | — |
| `bill_05_ease.ogg` | Settling the **LAST** remaining obligation of the current month | Internal Event (`monthCompleted`) | `100%` (replaces `itemSettled` — **never** both together) |
| `bill_06_settled.ogg` | Marking any item as paid/settled | Internal Event (`itemSettled`) | `85%` |
| `bill_07_echo.ogg` | Selectable option | Library | — |
| `bill_08_veil.ogg` | Successfully adding & persisting a new item | Internal Event (`itemAdded`) | `70%` |
| `bill_09_due.ogg` | Bills due today (`daysBefore === 0`) & overdue | External Channel | `rebill_ch_due_bill_09_due` (`IMPORTANCE_HIGH`) |
| `bill_10_seal.ogg` | Selectable option | Library | — |

**Strict Audio UX & Technical Rules:**
- **Never steal audio focus:** `AudioBridgePlugin.kt` uses `MediaPlayer` with `AudioAttributes.USAGE_MEDIA` + `CONTENT_TYPE_SONIFICATION` and **never** calls `requestAudioFocus`, so music/podcasts in other apps never pause or duck.
- **Native Loudness Boost (+12.5 dB):** Attaches Android `LoudnessEnhancer(player.audioSessionId)` with `setTargetGain(1250)` (millibels) and OS soft limiting so naturally quiet ambient `.ogg` tones are crisp and clearly audible without touching source files or device volume.
- **Web Audio Fallback Boost:** Routes `AudioBufferSourceNode` → `GainNode` (up to `2.8×`) → `DynamicsCompressorNode` (`threshold: -3`, `knee: 6`, `ratio: 12`, `attack: 0.002`, `release: 0.1`) → `destination`.
- **Silent/DND Respect:** Checks `AudioManager.ringerMode` (`RINGER_MODE_SILENT`, and `RINGER_MODE_VIBRATE` for non-preview) and `NotificationManager.currentInterruptionFilter` (`INTERRUPTION_FILTER_NONE`, and non-`ALL` filters for non-preview).
- **Debounce & No Overlap:** Minimum gap `140ms` (`90ms` for previews); stops & releases previous `MediaPlayer`/`LoudnessEnhancer` (or `AudioBufferSourceNode`) before starting a new sound.
- **Strict Trigger Hygiene:** Plays **only** after `localStorage` persistence succeeds (`persistState` returns `true`). **Never** plays on app launch, tab switching, editing, deleting, pausing/resuming, unmarking paid, failed saves, scrolling, UI re-renders, sync, or when current-month obligations count is `0`. `monthCompleted` is evaluated strictly against `filter: 'all'` in the current calendar month.

### 3.2 Local Notifications (`notifications.ts` + `@capacitor/local-notifications`)
- **Permissions (`AndroidManifest.xml`):** `INTERNET`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`.
- **Dedicated Channels:** 3 separate Android channels (`general`, `upcoming`, `due`) created via `AudioBridgePlugin.ensureChannels()`. Existing channels are **never** deleted or reset during startup/sync.
- **Explicit Sound Change Strategy (Android 8+ API 26+):** Because Android locks a channel's sound once created, selecting a new `.ogg` (or `Silent / None`) in Settings calls `AudioBridgePlugin.switchChannelSound()` which creates a new sound-keyed channel ID (`rebill_ch_<type>_<soundId>`) and deletes only the retired unused channel.
- **Scheduling:** On data/time/language/currency/channel change, cancels pending IDs `>= 1000`, skips paused items or `reminderEnabled === false`, computes the next unpaid occurrence up to `14` cycles ahead at `settings.notificationTime` (`HH:mm`), routes `daysBefore === 0` or overdue items to `due` channel and future reminders to `upcoming`, and schedules with `allowWhileIdle: true` and deterministic FNV-1a hashed ID (`>= 1000`). Small icon: `ic_stat_rebill`.
- **Test Notifications:** Reserved IDs `777` (general), `778` (upcoming), `779` (due), fired `1.5s` out.

### 3.3 Five Native Android Home Screen Widgets (`WidgetBridgePlugin.kt` + `widgets/*.kt`)
- **Data Bridge:** `useAppStore.ts` calls `syncNativeWidgets(state)` automatically on mount and on any change to items, paidRecords, categories, theme, accentPreset, language, currency, FX rates, or widget settings. Serializes a complete pre-formatted `WidgetSnapshot` JSON into `SharedPreferences` (`rema_widget_prefs` / `widget_snapshot_json`) and triggers `WidgetUpdater.updateAllWidgets()`.
- **Styling & RTL/LTR:** All 5 widgets use `24dp` rounded rectangle drawables (`widget_bg_rounded.xml`, `widget_border_rounded.xml`), tabular numerals (`android:fontFeatureSettings="tnum"`), Bitmap-drawn anti-aliased rounded progress bars (mirroring fill direction in RTL), and explicit `*_ltr.xml` / `*_rtl.xml` wrapper layouts including a shared `*_content.xml`.
- **Customization:** `themeStyle` (`follow` / `light` / `dark`), `opacity` (`solid` alpha `255` / `soft` `230` / `translucent` `196`), `privacyMode` (masks all money values to `•••` while keeping names & dates visible), `showMetaTags` (payment method or category tag on rows).
- **Widget Metadata:** All 5 declared as exported `APPWIDGET_UPDATE` receivers in `AndroidManifest.xml`, `resizeMode="horizontal|vertical"`, `updatePeriodMillis="1800000"` (30 min), `widgetCategory="home_screen"`, `previewLayout` (Android 12+), and localized names/descriptions across all 10 Android `values*/strings.xml` folders (`values`, `values-ar`, `values-es`, `values-fr`, `values-de`, `values-tr`, `values-hi`, `values-in`, `values-zh`, `values-ja`).

| # | Provider Class | Grid Size (`minWidth×minHeight`) | Content | Deep Link |
|---|---|---|---|---|
| 1 | `RemainingCompactWidgetProvider` | `2×1` (`110×40dp`) | Remaining label, bold remaining amount, paid pill, mini progress bar | `rema://home` |
| 2 | `NextUpSpotlightWidgetProvider` | `2×2` (`110×110dp`) | Nearest unpaid item badge/initial, countdown pill, name, amount, due date | `rema://home` |
| 3 | `UpcomingListWidgetProvider` | `4×2` (`250×110dp`) | Header + remaining pill + next 3–4 upcoming renewal rows | `rema://home` |
| 4 | `InsightsBentoWidgetProvider` | `4×2` (`250×110dp`) | Active count pill + 2 Bento tiles (True Monthly Cost & Payments/Installments progress) | `rema://insights` |
| 5 | `DashboardWidgetProvider` | `4×3` (`250×180dp`) | Remaining + paid pill + progress bar + quick **`+`** button + next 3 upcoming rows | `rema://home` & **`+`** → `rema://add` |

- **Deep-Link Intent Filter:** `MainActivity` (`launchMode="singleTask"`) registers `ACTION_VIEW` for scheme `rema`. `App.tsx` handles both `appUrlOpen` and `getLaunchUrl()` for `rema://add` (opens Add sheet), `rema://insights` (opens Insights tab), and `rema://home` / `calendar` (opens Calendar tab).

### 3.4 Native PDF Report Exporter (`pdfReport.ts`)
- **Periods:** `weekly` (today → +6d), `monthly` (1st → last of current month), `yearly` (Jan 1 → Dec 31), `custom` (start/end date pickers, auto-swaps if reversed).
- **Deterministic A4 Rendering:** Renders HTML/table markup (NO flex/grid that confuses `html2canvas`) inside an off-screen `794×1122px` host container with `direction: rtl|ltr` and appropriate font family, waits for `document.fonts.ready`, captures at `scale: 2`, converts to JPEG (`0.92` quality), and places onto A4 `jsPDF` pages.
- **Page Structure:** Header (app icon + period title + date range + generated date) → 2×2 pastel KPI cards (Total Period Spend, Paid/Remaining, True Monthly Cost + Yearly Projection, Payments & Installments) → Category Breakdown progress bars → paginated itemized table (max `5–8` rows on page 1, `17` rows on subsequent pages so rows **never** slice mid-line) + page footer `Rebill · i / N`.
- **Native Share Sheet:** On Capacitor native, writes base64 PDF to `Directory.Cache` via `@capacitor/filesystem` and invokes `Share.share(...)`. On web, triggers `pdf.save(fileName)`.

### 3.5 Hardware Back Button, Status Bar & Haptics
- **Hardware Back Button (`App.tsx` via `@capacitor/app`):** Priority order: exit app if onboarding not finished → close PDF modal → close Add/Edit sheet → dismiss selected calendar day popover → navigate back to `calendar` tab → exit app.
- **System Bars (`MainActivity.java`):** Uses `WindowCompat.setDecorFitsSystemWindows(window, false)`, `ViewCompat.setOnApplyWindowInsetsListener` applying `statusBars | displayCutout` top/side padding and `navigationBars` bottom padding directly to `android.R.id.content`, plus `WindowInsetsControllerCompat.setAppearanceLightStatusBars(!isDark)` and opaque matching background (`#F7F7F5` light / `#111110` dark). Re-applied on `onResume` and live on theme change via `AudioBridge.setSystemBars`.
- **Haptics (`haptics.ts`):** `hapticLight()` (tabs, pills, toggles, pickers), `hapticMedium()`, `hapticSuccess()` (save, restore defaults, test notif, refresh widgets, onboarding finish) — all guarded by `Capacitor.isNativePlatform()`.

---

## 4. Exact Data Models & Business Logic Formulas

### 4.1 TypeScript Data Schemas (`src/types.ts`)

```ts
export type Language = 'en' | 'ar' | 'es' | 'fr' | 'de' | 'tr' | 'hi' | 'id' | 'zh' | 'ja';
export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentPreset = 'classic' | 'ocean' | 'sage' | 'terracotta' | 'mono';
export type BillingCycle = 'monthly' | 'yearly' | 'debt';
export type CycleFilter = 'all' | 'monthly' | 'yearly';
export type SubscriptionStatus = 'active' | 'paused';
export type TabId = 'calendar' | 'categories' | 'insights' | 'settings';
export type StartTabId = 'calendar' | 'categories' | 'insights';
export type CategoryColorKey = 'royal' | 'butter' | 'coral' | 'mint' | 'sky' | 'peach';
export type LogoMode = 'auto' | 'custom';
export type ReportPeriod = 'weekly' | 'monthly' | 'yearly' | 'custom';

export type SoundId =
  | 'bill_01_balance' | 'bill_02_twin' | 'bill_03_lift' | 'bill_04_clarity'
  | 'bill_05_ease' | 'bill_06_settled' | 'bill_07_echo' | 'bill_08_veil'
  | 'bill_09_due' | 'bill_10_seal' | 'none';

export type InternalSoundEvent = 'itemAdded' | 'itemSettled' | 'monthCompleted';
export type ExternalNotificationChannelType = 'general' | 'upcoming' | 'due';
export type WidgetThemeStyle = 'follow' | 'light' | 'dark';
export type WidgetOpacityPreset = 'solid' | 'soft' | 'translucent';

export interface CustomBadge { emoji: string; bgColor: string; textColor: string; }

export interface SubscriptionItem {
  id: string;                 // 'sub-<timestamp>-<rand>'
  name: string;
  website?: string;
  amount: number;             // In item's currency
  currency?: string;          // Defaults to app currency
  cycle: BillingCycle;
  categoryId: string;
  renewalDate: string;        // 'YYYY-MM-DD'
  logoMode: LogoMode;
  brandColor?: string;
  brandTextColor?: string;
  brandShort?: string;
  customBadge?: CustomBadge;
  status?: SubscriptionStatus;// Defaults to 'active'
  paymentMethod?: string;
  notes?: string;
  reminderEnabled?: boolean;  // Defaults to true
  reminderDaysBefore?: number;// 0..30, defaults to 1
  totalDebtAmount?: number;
  paidDebtAmount?: number;
  totalInstallments?: number;
  paidInstallments?: number;
  createdAt: string;          // ISO timestamp
}

export interface Category {
  id: string;
  nameAr: string;
  nameEn: string;
  color: CategoryColorKey;
  icon: string;
  isDefault?: boolean;
}

export interface SoundSettings {
  internalEnabled: boolean;
  internalVolume: number;     // 0..100 master scale
  internalSounds: Record<InternalSoundEvent, SoundId>;
  externalSounds: Record<ExternalNotificationChannelType, SoundId>;
  channelIds: Record<ExternalNotificationChannelType, string>;
}

export interface WidgetSettings {
  themeStyle: WidgetThemeStyle;
  opacity: WidgetOpacityPreset;
  privacyMode: boolean;
  showMetaTags: boolean;
}

export interface AppSettings {
  language: Language;
  currency: string;           // ISO 4217 code (default 'SAR')
  weekStartsOnSunday: boolean;
  theme: ThemeMode;
  accentPreset: AccentPreset;
  defaultTab: StartTabId;
  monthlyBudget?: number;
  usdToSarRate: number;       // Default 3.75
  customRates?: Record<string, number>;
  onboardingCompleted?: boolean;
  notificationTime: string;   // 'HH:mm' (default '10:00')
  sounds?: SoundSettings;
  widgets?: WidgetSettings;
}

// Key format: "<itemId>::<YYYY>-<MM>"
export type PaidRecords = Record<string, boolean>;

export interface AppState {
  version: number;            // 6
  schemaTag?: string;         // 'CLEAN_START_V2'
  items: SubscriptionItem[];
  categories: Category[];
  paidRecords: PaidRecords;
  settings: AppSettings;
}
```

### 4.2 Exact Calculation Formulas (`src/utils/calculations.ts`)
- **Multi-Currency Conversion (USD Pivot):**
  $$\text{converted} = \frac{\text{amount}}{\text{rateToUsd}(\text{from})} \times \text{rateToUsd}(\text{to})$$
  `rateToUsd` priority: `USD` → `1`, `customRates[code]` if `> 0`, `SAR` → `settings.usdToSarRate`, else static rate from `CURRENCIES`.
- **Day Clamping:** For month `(year, month0)`, renewal day is `Math.min(anchorDay, lastDayOfMonth)`. Yearly items appear only when `anchorMonth0 === month0`; monthly and debt items appear every month. Paused items (`status === 'paused'`) are excluded everywhere.
- **Monthly Equivalent:** `cycle === 'yearly' ? converted / 12 : converted`.
- **Remaining This Month (`calculateHeroMetrics`):**
  - `totalMonthAmount = Σ converted(occ)` for active occurrences matching `cycleFilter` in `(viewYear, viewMonth0)`.
  - `paidAmount = Σ converted(occ)` where `paidRecords["<id>::<YYYY>-<MM>"] === true`.
  - `remainingAmount = Math.max(0, totalMonthAmount - paidAmount)`.
- **True Monthly Cost (`calculateInsights`):**
  - `monthlyPlansSum = Σ converted(item)` where `cycle === 'monthly'` and active.
  - `yearlyAmortizedSum = (Σ converted(item) where cycle === 'yearly' and active) / 12`.
  - `trueMonthlyCost = monthlyPlansSum + yearlyAmortizedSum` *(deliberately excludes `debt`/installments)*.
  - `yearlyProjection = trueMonthlyCost * 12`.
  - `monthlySharePct = trueMonthlyCost > 0 ? Math.round((monthlyPlansSum / trueMonthlyCost) * 100) : 0`.
  - `yearlySharePct = trueMonthlyCost > 0 ? 100 - monthlySharePct : 0`.
- **Installments / Debt Progress:**
  - `rawTotal = item.totalDebtAmount > 0 ? item.totalDebtAmount : item.amount * (item.totalInstallments || 1)`
  - `rawPaid = clamp(item.paidDebtAmount ?? 0, 0, rawTotal)`
  - `debtRemainingAmount = Math.max(0, debtTotalAmount - debtPaidAmount)`
  - `debtPaidPct = debtTotalAmount > 0 ? Math.min(100, Math.round((debtPaidAmount / debtTotalAmount) * 100)) : 0`
- **Debt Sync on `togglePaid(itemId, year, month0)`:**
  - Toggling unpaid → paid sets `paidRecords[key] = true` (`delta = +1`); paid → unpaid deletes `key` (`delta = -1`).
  - If `item.cycle === 'debt'`, shifts `paidDebtAmount` by `delta * item.amount` (clamped `[0, totalAmt]`, rounded to 2 decimals) and `paidInstallments` by `delta` (clamped `[0, totalInstallments]`).
- **6-Month Spending Rhythm:** For `offset = 5..0`, computes `(refYear, refMonth0 - offset)` summing active `monthly` items + `yearly` items matching that month + active `debt` items where `total === 0 || paid < total || offset === 0`. `sixMonthAverage = sum / 6`.
- **Sound Volume Scaling:** `finalVol = clamp(INTERNAL_EVENT_BASE_VOLUMES[event] * (internalVolume / 100), 0, 1)`.

---

## 5. Assets Inventory (What Needs to Be Copied to the New Folder)

Only these binary/static assets cannot be generated as plain code and should be copied into a fresh Codex project:

### 5.1 Original 10 `.ogg` Audio Files (Copy Byte-for-Byte — Do NOT Re-Encode)
- **Web path:** `public/sounds/`
- **Android path:** `android/app/src/main/res/raw/`
- Files (exact names & sizes):
  - `bill_01_balance.ogg` (`15,628 B`), `bill_02_twin.ogg` (`15,799 B`), `bill_03_lift.ogg` (`18,100 B`), `bill_04_clarity.ogg` (`16,073 B`), `bill_05_ease.ogg` (`15,068 B`), `bill_06_settled.ogg` (`12,517 B`), `bill_07_echo.ogg` (`14,569 B`), `bill_08_veil.ogg` (`11,723 B`), `bill_09_due.ogg` (`13,830 B`), `bill_10_seal.ogg` (`13,254 B`).

### 5.2 App Logo, Notification Icon, Launcher Icons & Splash Screens
- **Web/PWA icons (`public/`):** `icon.svg`, `favicon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`.
- **Android notification small icon:** `android/app/src/main/res/drawable/ic_stat_rebill.png` (`3,147 B`).
- **Android adaptive/legacy launcher icons:** `android/app/src/main/res/mipmap-{anydpi-v26,mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher*` + `drawable/ic_launcher_background.xml` + `drawable-v24/ic_launcher_foreground.xml`.
- **Android splash screens:** `android/app/src/main/res/drawable/splash.png` and `drawable-{land,port}-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/splash.png` (background `#020B2F`).

### 5.3 All 109 Offline Brand PNG Icons (`public/brands/<id>.png`)
Matched via `BRAND_DICTIONARY` in `src/data/brands.ts` (Arabic search normalizes tashkeel, `أ/إ/آ→ا`, `ة→ه`, `ى→ي`).

| Category | PNG File IDs (English / Arabic Aliases) |
|---|---|
| **Saudi Telecom & Internet (9)** | `stc` (STC / إس تي سي، سوا، فايبر), `mobily` (Mobily / موبايلي), `zain` (Zain / زين), `redbullmobile` (Red Bull Mobile / ريد بول موبايل), `virginmobile` (Virgin Mobile / فيرجن موبايل), `salam` (Salam / سلام), `jawwy` (Jawwy / جوي), `lebara` (Lebara / ليبارا), `starlink` (Starlink / ستارلينك) |
| **Streaming, Sports, Audio & Reading (26)** | `thmanyah` (Thmanyah / ثمانية), `shahid` (Shahid VIP / شاهد), `tod` (TOD / تود), `beinsports` (beIN SPORTS / بي إن سبورتس), `osn` (OSN+ / أو إس إن+), `starzplay` (StarzPlay / ستارزبلاي), `netflix` (Netflix / نتفليكس), `youtube` (YouTube Premium / يوتيوب), `youtubemusic` (YouTube Music / يوتيوب ميوزك), `disney` (Disney+ / ديزني بلس), `amazon` (Amazon Prime / أمازون برايم), `crunchyroll` (Crunchyroll / كرانشي رول), `appletv` (Apple TV+ / أبل تي في+), `anghami` (Anghami / أنغامي), `spotify` (Spotify / سبوتيفاي), `applemusic` (Apple Music / أبل ميوزك), `deezer` (Deezer / ديزر), `tidal` (Tidal / تايدال), `soundcloud` (SoundCloud Go+ / ساوند كلاود), `audible` (Audible / أوديبل), `kindle` (Kindle Unlimited / كيندل), `storytel` (Storytel / ستوريتل), `abjjad` (Abjjad / أبجد), `watchit` (Watch IT / واتش إت), `yangoplay` (Yango Play / يانجو بلاي), `stctv` (STC TV / إس تي سي تي في), `patreon` (Patreon / باتريون) *(27 total)* |
| **Gaming (12)** | `playstation` (PlayStation Plus / بلايستيشن بلس), `xbox` (Xbox Game Pass / إكس بوكس), `nintendo` (Nintendo Online / نينتندو), `steam` (Steam / ستيم), `discord` (Discord Nitro / ديسكورد نيترو), `eaplay` (EA Play / إي إيه بلاي), `ubisoft` (Ubisoft+ / يوبيسوفت+), `roblox` (Roblox / روبلوكس), `fortnite` (Fortnite Crew / فورتنايت), `applearcade` (Apple Arcade / أبل آركيد), `geforcenow` (GeForce NOW / جي فورس ناو), `twitch` (Twitch Turbo / تويتش) |
| **BNPL, Delivery & Regional (14)** | `tabby` (Tabby / تابي), `tamara` (Tamara / تمارا), `mispay` (Mispay / مس باي), `madfu` (Madfu / مدفوع), `hungerstation` (HungerStation Plus / هنقرستيشن), `jahez` (Jahez Prime / جاهز), `keeta` (Keeta / كيتا), `noon` (Noon One / نون ون), `ninja` (Ninja / نينجا), `careem` (Careem Plus / كريم بلس), `uber` (Uber One / أوبر ون), `talabat` (Talabat Pro / طلبات), `mrsool` (Mrsool / مرسول), `toyou` (ToYou / تويو) |
| **AI, Cloud, Apps & Productivity (39)** | `chatgpt` (ChatGPT Plus / شات جي بي تي), `googleone` (Google One & Gemini / جوجل ون، جيميناي), `claude` (Claude Pro / كلود برو), `perplexity` (Perplexity Pro / بيربلكسيتي), `midjourney` (Midjourney / ميدجورني), `grok` (Grok / جروك), `cursor` (Cursor / كيرسر), `github` (GitHub / جيت هب، كوبايلوت), `icloud` (iCloud+ / آي كلاود+), `appleone` (Apple One / أبل ون), `microsoft365` (Microsoft 365 / مايكروسوفت 365), `dropbox` (Dropbox / دروبوكس), `onedrive` (OneDrive / ون درايف), `googledrive` (Google Drive / جوجل درايف), `adobe` (Adobe CC / أدوبي), `canva` (Canva Pro / كانفا), `figma` (Figma / فيجما), `notion` (Notion / نوشن), `capcut` (CapCut Pro / كاب كت), `envato` (Envato / إنفاتو), `freepik` (Freepik / فري بيك), `grammarly` (Grammarly / جرامرلي), `zoom` (Zoom / زوم), `slack` (Slack / سلاك), `linkedin` (LinkedIn Premium / لينكدإن), `duolingo` (Duolingo Super / دولينجو), `coursera` (Coursera Plus / كورسيرا), `udemy` (Udemy / يوديمي), `skillshare` (Skillshare / سكيل شير), `snapchat` (Snapchat+ / سناب شات بلس), `xpremium` (X Premium / إكس، تويتر), `telegram` (Telegram Premium / تيليجرام), `onepassword` (1Password / ون باسورد), `bitwarden` (Bitwarden / بت واردن), `nordvpn` (NordVPN / نورد في بي إن), `expressvpn` (ExpressVPN / إكسبريس), `surfshark` (Surfshark / سيرف شارك), `proton` (Proton / بروتون), `ring` (Ring Protect / رينج) |
| **Fitness & Wellness (8)** | `fitnesstime` (Fitness Time / وقت اللياقة), `puregym` (PureGym / بيور جيم), `gymnation` (GymNation / جيم نيشن), `whoop` (Whoop / ووب), `applefitness` (Apple Fitness+ / أبل فيتنس+), `strava` (Strava / سترافا), `calm` (Calm / كالم), `headspace` (Headspace / هيدسبيس) |

*(Total verified files in `public/brands/`: **109** PNGs; 9 + 27 + 12 + 14 + 39 + 8 = 109.)*

---

## 6. Engineering Post-Mortem: Bugs Faced & How They Were Solved (CRITICAL FOR CODEX)

| # | Bug / Pitfall | Exact Root Cause & Fix That Worked |
|---|---|---|
| 1 | **Material Symbols icon font baseline drift & shifted `+` button** | Android WebView rendered variable font glyphs off-center vertically inside circular pills and bottom nav FAB. **Fix:** Removed all 113 `material-symbols-outlined` usages and installed `lucide-react` behind an `AppIcon.tsx` wrapper using crisp inline SVGs (`strokeWidth={2}`, `block shrink-0`) inside `inline-flex items-center justify-center` boxes. *(Also remove the unused Material Symbols `<link>` from `index.html` in the new build.)* |
| 2 | **Android 15 / SDK 35 white-on-white status bar icons & content bleeding behind clock** | Edge-to-edge defaults on `targetSdk 35` ignore legacy Capacitor `StatusBar` calls alone. **Fix:** In `MainActivity.java`, set `WindowCompat.setDecorFitsSystemWindows(window, false)`, apply `statusBars \| displayCutout` + `navigationBars` inset padding to `android.R.id.content` via `ViewCompat.setOnApplyWindowInsetsListener`, set matching solid decor/content background (`#F7F7F5` / `#111110`), and toggle `WindowInsetsControllerCompat.setAppearanceLightStatusBars(!isDark)`. Expose `AudioBridge.setSystemBars` and call it live from `useAppStore.ts` + `onResume()`. |
| 3 | **Partial localization & English leaks in Onboarding / Settings** | Helper `makeLang()` merged partial overrides onto `EN`, leaking English strings in new screens (Settings presets, Week Starts On, Manage Categories, Notifications, Onboarding). **Fix:** Split `i18n.ts` into 10 complete, strictly typed `TranslationDict` files (`src/utils/locales/*.ts`, 285 keys each), removed all `lang === 'ar' ? ... : ...` ternaries in UI/notifications/PDF/widgets, and ran an automated Node/Vite verification script verifying key parity & empty/untranslated strings across all 10 locales. |
| 4 | **Naturally soft `.ogg` files barely audible at 100% phone volume** | Original ambient `.ogg` tones are mastered very softly; initial `SoundPool` volumes (`35% / 55% / 65%`) were nearly inaudible. **Fix:** Raised calibrated defaults to `70% / 85% / 100%`. In `AudioBridgePlugin.kt`, switched to `MediaPlayer` + `LoudnessEnhancer(player.audioSessionId)` with `setTargetGain(1250)` (**+12.5 dB** clean boost with OS soft limiter) while keeping `.ogg` files untouched and never requesting audio focus. In Web Audio (`audioManager.ts`), routed `GainNode` (up to `2.8×`) through a `DynamicsCompressorNode` soft limiter. |
| 5 | **Broken / overlapping Arabic glyphs in exported PDF** | `jsPDF` built-in fonts fail to shape Arabic ligatures, and `html2canvas` misaligns CSS flex/grid inside Arabic RTL blocks. **Fix:** Render deterministic HTML `<table>` layouts with explicit `colgroup` widths in an off-screen `794px` host container using `IBM Plex Sans Arabic`, await `document.fonts.ready`, rasterize at `scale: 2` → JPEG (`0.92`), and paginate strictly by fixed row counts (`5–8` page 1, `17` thereafter) so rows never split mid-page. |
| 6 | **Android 8+ (API 26+) ignores changed notification channel sounds** | Android locks notification channel audio after first creation. **Fix:** Never reset/delete channels on app launch/sync; instead key each channel ID to its sound (`rebill_ch_<type>_<soundId>`). Only when the user explicitly selects a new sound (or taps Restore Default Sounds) does `switchChannelSound()` create the new channel and delete the old unused one. |
| 7 | **Tailwind Dark Mode cache / config mismatch** | Use explicit `darkMode: 'class'` in `tailwind.config.js`, apply/remove `dark` on `document.documentElement`, and update `<meta name="theme-color">` alongside native status bar styling. |
| 8 | **RTL bidi parentheses wrapping (`USD → SAR`)** | Arabic Settings wrapped `(USD → SAR)` backwards across two lines. **Fix:** Removed parentheses from the translated label and rendered `USD → SAR` inside a dedicated `<span dir="ltr">` pill badge. |
| 9 | **PWA install banner appearing inside native Android APK** | Gate the install prompt card with `!Capacitor.isNativePlatform()`. |
| 10 | **Cramped horizontal Categories carousel** | Replaced with a vertical 2-column grid (`grid-cols-2 gap-3`, `min-h-[148px]`) so all 4+ categories are visible at a glance with breathing room. |
| 11 | **Dual-language Add Category inputs confusion** | Replaced separate Arabic + English inputs with a single universal `Category Name` field (saving the entered string to both `nameAr` and `nameEn`). |
| 12 | **Old mock/demo seed data reappearing on update** | Removed `createSeedState()` and "Load Sample Data" button completely; added schema guard `CLEAN_START_V2` (`version: 6`) that performs a one-time wipe of pre-existing test data + cancels stale scheduled notifications via `cancelAllScheduledNotifications()`. |
| 13 | **Initial HTML flash of RTL Arabic before English-first mount** | Current `index.html` still starts with `<html lang="ar" dir="rtl">` (and `manifest.json` has `lang: "ar", dir: "rtl"`). In the new project, initialize both as `lang="en" dir="ltr"` so fresh installs don't flash RTL before React hydrates. |

---

## 7. What Was NOT Implemented & Known Limitations

- **No Cloud Sync / User Accounts:** All data is local-only (`localStorage` + manual JSON backup/restore).
- **No Bank Linking / SMS Auto-Parsing:** Users manually add/edit subscriptions and mark them paid.
- **No Live Online FX Rate API:** Uses static baseline rates for 40 currencies + user-editable `USD → SAR` rate (`customRates` schema exists but UI currently exposes only `USD → SAR`).
- **No iOS Build / Native iOS Widgets:** Project targets Android (`@capacitor/android`) and Web/PWA only.
- **No Release Keystore Signing:** Built as unsigned/debug APK via `gradlew.bat assembleDebug` (no `signingConfigs.release` keystore configured).
- **No Home Screen Widget Inline "Mark Paid" Action:** Tapping widgets deep-links into the app (`rema://home`, `rema://insights`, `rema://add`) rather than mutating state directly from `RemoteViews`.
- **Android Platform Caveats:**
  - `previewLayout`, `targetCellWidth`, and `targetCellHeight` render live widget previews only on Android 12+ (API 31+); older devices fall back to `initialLayout` and `minWidth`/`minHeight`.
  - Android 8+ enforces OS-level user overrides on notification channels once created; `openChannelSettings` lets users jump straight to OS settings.
  - `LoudnessEnhancer` availability varies slightly across OEM Android ROMs (wrapped in safe `try/catch` fallback).
  - Single-letter/loanword overlap: `fr` (`Apps & Cloud`, `Service`), `de` (`Warm`, `Apps & Cloud`, `Status`, `System`), `id` (`Streaming & Media`, `Status`, `Solid`) intentionally share a few universal loanwords with English.
  - Bundle size warning from Vite (>500 kB single chunk due to `jspdf` + `html2canvas` + `lucide-react`); functionally fine, optional lazy-import code-splitting recommended in the rebuild.
  - Legacy cleanup note: `index.html` in this old repo still includes an unused Google Fonts `<link>` for `Material+Symbols+Outlined` — omit it in the fresh build.

---

## 8. "Start From Scratch" Kickoff Instruction Block for Codex

Copy and paste this block when starting Codex in a **brand-new empty folder** (alongside the copied `public/sounds/`, `public/brands/`, and launcher/app icon assets from Section 5):

```text
Build a brand-new, production-ready offline-first Subscriptions, Bills & Installments Manager Android app named "Rebill" (package id: com.rema.subscriptions) from scratch in this empty directory, using CODEX_BLUEPRINT.md as your single source of truth.

Requirements:
1. Stack: React 19 + TypeScript + Vite + Tailwind CSS (darkMode: 'class', @tailwindcss/forms) + lucide-react (NO Material Symbols font!) + Capacitor 6 Android + Kotlin.
2. Start completely clean: zero mock/demo subscriptions (items: []), 4 default categories (Gaming, Streaming & Media, Payments & Installments, Apps & Cloud), English-first 4-slide Onboarding with instant 10-language switching (index.html lang="en" dir="ltr").
3. Complete 10-language localization (en, ar, es, fr, de, tr, hi, id, zh, ja) with strict TypeScript key parity, zero English leaks, and an automated verification script.
4. Implement every screen and exact design token from Sections 1 & 2, including the spiral-bound Calendar, vertical 2-column Categories with single-field Create Category form, 6-section Insights, Add/Edit sheet with 109 offline brands + 40 currencies, and collapsible accordion Settings screen.
5. Implement native Android capabilities from Section 3:
   - AudioBridgePlugin.kt (MediaPlayer + LoudnessEnhancer +12.5 dB boost, non-intrusive / zero audio focus, respects Silent/DND, untouched .ogg files, 3 Android notification channels with sound-keyed rotation, plus Web Audio GainNode + DynamicsCompressorNode limiter fallback).
   - MainActivity.java with WindowCompat edge-to-edge safe-area insets and WindowInsetsControllerCompat light/dark status bar icons (SDK 35 compatible).
   - WidgetBridgePlugin.kt + all 5 RTL/LTR RemoteViews Android widgets with Privacy Mode, opacity presets, accent sync, and deep links (rema://home, rema://insights, rema://add).
   - Deterministic A4 table-based PDF report exporter with RTL Arabic glyph support and native Share Sheet.
6. Avoid every single pitfall listed in Section 6 (Engineering Post-Mortem).
7. Verify with zero untranslated strings, zero TypeScript errors (`tsc -b`), clean `npm run build`, `npx cap sync android`, and `gradlew.bat assembleDebug`, then export `release-apk\Rema-Subscriptions.apk`.
```

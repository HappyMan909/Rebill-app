export type Language = 'en' | 'ar' | 'es' | 'fr' | 'de' | 'tr' | 'hi' | 'id' | 'zh' | 'ja';

export type ThemeMode = 'light' | 'dark' | 'system';

export type AccentPreset = 'classic' | 'ocean' | 'sage' | 'terracotta' | 'mono';

export type BillingCycle =
  | 'monthly'
  | 'quarterly'
  | 'semi_annual'
  | 'yearly'
  | 'installment'
  | 'prepaid';

export type CycleFilter = 'all' | 'monthly' | 'yearly' | 'prepaid';

export type UpcomingSortBy =
  | 'date'
  | 'amount_desc'
  | 'amount_asc'
  | 'name_asc'
  | 'category'
  | 'cycle';

export type ItemCurrency = string; // Any of the 40 supported ISO currency codes

export type SubscriptionStatus = 'active' | 'paused' | 'completed' | 'expired';

export type TabId = 'calendar' | 'categories' | 'insights' | 'settings';

export type StartTabId = 'calendar' | 'categories' | 'insights';

export type CategoryColorKey =
  | 'mint'
  | 'emerald'
  | 'teal'
  | 'sky'
  | 'royal'
  | 'indigo'
  | 'lavender'
  | 'rose'
  | 'coral'
  | 'peach'
  | 'butter'
  | 'bronze'
  | 'slate'
  | 'charcoal';

export type LogoMode = 'auto' | 'custom';

export type ReportPeriod = 'weekly' | 'monthly' | 'yearly' | 'custom';

export type SoundId =
  | 'bill_01_balance'
  | 'bill_02_twin'
  | 'bill_03_lift'
  | 'bill_04_clarity'
  | 'bill_05_ease'
  | 'bill_06_settled'
  | 'bill_07_echo'
  | 'bill_08_veil'
  | 'bill_09_due'
  | 'bill_10_seal'
  | 'none';

export type InternalSoundEvent = 'itemAdded' | 'itemSettled' | 'monthCompleted';

export type ExternalNotificationChannelType = 'general' | 'upcoming' | 'due';

export interface SoundSettings {
  internalEnabled: boolean;
  /** Optional explicit haptics toggle; defaults to internalEnabled when omitted (additive migration). */
  hapticsEnabled?: boolean;
  /** Master internal sound scale (0..100). At 100%, events play at their calibrated defaults (35%, 55%, 65%). */
  internalVolume: number;
  internalSounds: Record<InternalSoundEvent, SoundId>;
  externalSounds: Record<ExternalNotificationChannelType, SoundId>;
  /** Active Android channel IDs per notification type so channels are never reset without explicit user action. */
  channelIds: Record<ExternalNotificationChannelType, string>;
}

export type WidgetThemeStyle = 'follow' | 'light' | 'dark';

export type WidgetOpacityPreset = 'solid' | 'soft' | 'translucent';

export interface WidgetSettings {
  themeStyle: WidgetThemeStyle;
  opacity: WidgetOpacityPreset;
  privacyMode: boolean;
  showMetaTags: boolean;
}

export interface CustomBadge {
  emoji: string;
  bgColor: string;
  textColor: string;
}

export type AppLockDelay = 0 | 60 | 300;

export interface AppLockSettings {
  enabled: boolean;
  /** Salted SHA-256 hex digest of the 4-digit PIN */
  pinHash?: string;
  biometricEnabled: boolean;
  /** Lock delay in seconds after app moves to background (0 = immediately) */
  delaySeconds: AppLockDelay;
}

export type ExchangeRatesSource = 'default' | 'online' | 'manual';

export interface PaymentMethod {
  id: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  color: CategoryColorKey;
  isDefault?: boolean;
}

export interface SubscriptionItem {
  id: string;
  name: string;
  website?: string;
  amount: number; // In item's currency
  currency?: ItemCurrency; // Defaults to app currency if omitted
  cycle: BillingCycle;
  categoryId: string;
  startDate: string; // ISO YYYY-MM-DD — strict lifecycle start boundary
  endDate?: string; // Optional ISO YYYY-MM-DD — expiration or final installment boundary
  prepaidDurationMonths?: number; // Optional preset duration (1, 3, 6, 12) for prepaid passes
  renewalDate: string; // YYYY-MM-DD (billing anchor date; equals endDate for prepaid)
  logoMode: LogoMode;
  brandColor?: string;
  brandTextColor?: string;
  brandShort?: string;
  customBadge?: CustomBadge;
  status?: SubscriptionStatus;
  paymentMethodId?: string;
  paymentMethod?: string; // Legacy free-text fallback / display snapshot
  notes?: string;
  reminderEnabled?: boolean;
  reminderDaysBefore?: number;
  // Installment / Payment Plan fields
  totalDebtAmount?: number;
  paidDebtAmount?: number;
  totalInstallments?: number;
  paidInstallments?: number;
  createdAt: string;
}

export interface Category {
  id: string;
  nameAr: string;
  nameEn: string;
  color: CategoryColorKey;
  icon: string; // Material Symbols icon name or emoji
  isDefault?: boolean;
}

export interface CurrencyConfig {
  code: string;
  symbolAr: string;
  symbolEn: string;
  nameAr: string;
  nameEn: string;
  rateToUsd: number; // Units of this currency per 1 USD
  decimals?: number; // Default 2
}

export interface AppSettings {
  language: Language;
  currency: string;
  weekStartsOnSunday: boolean;
  theme: ThemeMode;
  accentPreset: AccentPreset;
  defaultTab: StartTabId;
  lastSelectedCategoryId?: string;
  monthlyBudget?: number; // Optional monthly spending target in app currency
  usdToSarRate: number;
  customRates?: Record<string, number>; // Custom currency units per 1 USD
  ratesLastUpdated?: string; // ISO timestamp of last online/manual rate update
  ratesSource?: ExchangeRatesSource;
  onboardingCompleted?: boolean;
  notificationTime: string; // 'HH:mm'
  sounds?: SoundSettings;
  widgets?: WidgetSettings;
  appLock?: AppLockSettings;
}

export type PaidRecords = Record<string, boolean>;

export interface AppState {
  version: number;
  schemaTag?: string;
  items: SubscriptionItem[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  paidRecords: PaidRecords;
  settings: AppSettings;
}

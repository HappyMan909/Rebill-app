import type { AppState, Category, PaymentMethod } from '../types';
import { CATEGORY_COLOR_KEYS, CATEGORY_THEME_MAP, getCategoryTheme } from './palette';

export { CATEGORY_COLOR_KEYS, CATEGORY_THEME_MAP, getCategoryTheme };

export const CLEAN_START_VERSION = 6;
export const CLEAN_START_SCHEMA_TAG = 'CLEAN_START_V2';

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'gaming',
    nameAr: 'الألعاب',
    nameEn: 'Gaming',
    color: 'royal',
    icon: 'sports_esports',
    isDefault: true,
  },
  {
    id: 'streaming',
    nameAr: 'المشاهدة والترفيه',
    nameEn: 'Streaming & Media',
    color: 'butter',
    icon: 'play_circle',
    isDefault: true,
  },
  {
    id: 'debts',
    nameAr: 'المدفوعات والأقساط',
    nameEn: 'Payments & Installments',
    color: 'coral',
    icon: 'credit_score',
    isDefault: true,
  },
  {
    id: 'apps',
    nameAr: 'التطبيقات والسحابة',
    nameEn: 'Apps & Cloud',
    color: 'mint',
    icon: 'cloud_done',
    isDefault: true,
  },
];

export const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: 'mada',
    nameAr: 'مدى',
    nameEn: 'Mada',
    icon: 'credit_score',
    color: 'mint',
    isDefault: true,
  },
  {
    id: 'travel_card',
    nameAr: 'بطاقة السفر',
    nameEn: 'Travel Card',
    icon: 'flight',
    color: 'sky',
    isDefault: true,
  },
  {
    id: 'stc_pay',
    nameAr: 'STC Pay',
    nameEn: 'STC Pay',
    icon: 'smartphone',
    color: 'lavender',
    isDefault: true,
  },
  {
    id: 'apple_pay',
    nameAr: 'Apple Pay',
    nameEn: 'Apple Pay',
    icon: 'account_balance_wallet',
    color: 'charcoal',
    isDefault: true,
  },
  {
    id: 'visa_mastercard',
    nameAr: 'Visa / Mastercard',
    nameEn: 'Visa / Mastercard',
    icon: 'landmark',
    color: 'royal',
    isDefault: true,
  },
];

export const PAYMENT_METHOD_ICON_OPTIONS: string[] = [
  'credit_score',
  'account_balance_wallet',
  'landmark',
  'flight',
  'smartphone',
  'payments',
  'piggy_bank',
  'shield',
];

export const PAYMENT_METHOD_SUGGESTIONS = {
  ar: ['Apple Pay', 'مدى', 'بطاقة السفر', 'STC Pay'],
  en: ['Apple Pay', 'Mada', 'Travel Card', 'STC Pay'],
};

/**
 * Creates a clean, production-ready initial state with zero mock subscriptions,
 * zero mock bills, zero mock debts, and the 4 default categories ready for use.
 */
export function createEmptyState(): AppState {
  return {
    version: CLEAN_START_VERSION,
    schemaTag: CLEAN_START_SCHEMA_TAG,
    items: [],
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    paymentMethods: DEFAULT_PAYMENT_METHODS.map((pm) => ({ ...pm })),
    paidRecords: {},
    settings: {
      language: 'en',
      currency: 'SAR',
      weekStartsOnSunday: false,
      theme: 'light',
      accentPreset: 'classic',
      defaultTab: 'calendar',
      usdToSarRate: 3.75,
      onboardingCompleted: false,
      notificationTime: '10:00',
    },
  };
}

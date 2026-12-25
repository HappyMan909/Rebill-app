import type { AppState, Category, CategoryColorKey } from '../types';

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

export const CATEGORY_THEME_MAP: Record<
  CategoryColorKey,
  { bg: string; text: string; border: string; swatch: string }
> = {
  royal: {
    bg: 'bg-royal dark:bg-dark-royal',
    text: 'text-on-royal dark:text-dark-on-royal',
    border: 'border-royal dark:border-dark-royal',
    swatch: '#3E5CE8',
  },
  butter: {
    bg: 'bg-butter dark:bg-dark-butter',
    text: 'text-on-butter dark:text-dark-on-butter',
    border: 'border-butter dark:border-dark-butter',
    swatch: '#FFF0A8',
  },
  coral: {
    bg: 'bg-coral dark:bg-dark-coral',
    text: 'text-on-coral dark:text-dark-on-coral',
    border: 'border-coral dark:border-dark-coral',
    swatch: '#B84744',
  },
  mint: {
    bg: 'bg-mint dark:bg-dark-mint',
    text: 'text-on-mint dark:text-dark-on-mint',
    border: 'border-mint dark:border-dark-mint',
    swatch: '#C6ECC2',
  },
  sky: {
    bg: 'bg-sky dark:bg-dark-sky',
    text: 'text-on-sky dark:text-dark-on-sky',
    border: 'border-sky dark:border-dark-sky',
    swatch: '#CBE3FF',
  },
  peach: {
    bg: 'bg-peach dark:bg-dark-peach',
    text: 'text-on-peach dark:text-dark-on-peach',
    border: 'border-peach dark:border-dark-peach',
    swatch: '#FCD7C2',
  },
};

export const PAYMENT_METHOD_SUGGESTIONS = {
  ar: ['Apple Pay', 'مدى', 'بطاقة رقمية', 'STC Pay'],
  en: ['Apple Pay', 'Mada', 'Virtual Card', 'STC Pay'],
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

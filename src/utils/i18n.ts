import {
  CURRENCIES,
  getCurrencyConfig,
  getCurrencySymbol,
} from '../data/currencies';
import type { BillingCycle, Language, PaymentMethod } from '../types';
import { AR } from './locales/ar';
import { DE } from './locales/de';
import { EN } from './locales/en';
import { ES } from './locales/es';
import { FR } from './locales/fr';
import { HI } from './locales/hi';
import { ID } from './locales/id';
import { JA } from './locales/ja';
import { TR } from './locales/tr';
import type { TranslationDict } from './locales/types';
import { ZH } from './locales/zh';

export { CURRENCIES, getCurrencyConfig, getCurrencySymbol };
export type { TranslationDict };

export interface LanguageOption {
  code: Language;
  nativeName: string;
  englishName: string;
  dir: 'ltr' | 'rtl';
  locale: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr', locale: 'en-US' },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl', locale: 'ar-SA' },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr', locale: 'es-ES' },
  { code: 'fr', nativeName: 'Français', englishName: 'French', dir: 'ltr', locale: 'fr-FR' },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', dir: 'ltr', locale: 'de-DE' },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', dir: 'ltr', locale: 'tr-TR' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', dir: 'ltr', locale: 'hi-IN' },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', dir: 'ltr', locale: 'id-ID' },
  { code: 'zh', nativeName: '中文', englishName: 'Chinese', dir: 'ltr', locale: 'zh-CN' },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', dir: 'ltr', locale: 'ja-JP' },
];

export function getLanguageOption(lang: Language): LanguageOption {
  return LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];
}

export function isRtlLanguage(lang: Language): boolean {
  return getLanguageOption(lang).dir === 'rtl';
}

/** Always format numbers with Western digits 0-9 */
export function formatAmount(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function formatMoney(
  value: number,
  currencyCode: string,
  lang: Language,
  decimalsOverride?: number
): string {
  const cfg = getCurrencyConfig(currencyCode);
  const decimals = decimalsOverride ?? cfg.decimals ?? 2;
  const num = formatAmount(value, decimals);
  const sym = getCurrencySymbol(currencyCode, lang);
  if (currencyCode === 'USD' && lang === 'ar') {
    return `$${num}`;
  }
  return `${num} ${sym}`;
}

export function getMonthNames(lang: Language, short = false): string[] {
  const locale = `${getLanguageOption(lang).locale}-u-nu-latn`;
  const fmt = new Intl.DateTimeFormat(locale, { month: short ? 'short' : 'long' });
  return Array.from({ length: 12 }, (_, m) => fmt.format(new Date(2026, m, 15)));
}

export function getMonthName(monthIndex0: number, lang: Language, short = false): string {
  const idx = ((monthIndex0 % 12) + 12) % 12;
  return getMonthNames(lang, short)[idx];
}

export function getWeekdayLabels(lang: Language, weekStartsOnSunday: boolean): string[] {
  if (lang === 'ar') {
    return weekStartsOnSunday
      ? ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
      : ['إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت', 'أحد'];
  }
  const locale = `${getLanguageOption(lang).locale}-u-nu-latn`;
  const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short' });
  // 2026-01-04 is Sunday, 2026-01-05 is Monday
  const startDay = weekStartsOnSunday ? 4 : 5;
  return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2026, 0, startDay + i)));
}

export function formatDayMonth(
  year: number,
  monthIndex0: number,
  day: number,
  lang: Language,
  includeWeekday = false
): string {
  const d = new Date(year, monthIndex0, day);
  const locale = `${getLanguageOption(lang).locale}-u-nu-latn`;
  const month = getMonthName(monthIndex0, lang, true);
  if (!includeWeekday) {
    return lang === 'ar' ? `${day} ${month}` : `${month} ${day}`;
  }
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d);
  return lang === 'ar' ? `${weekday}، ${day} ${month}` : `${weekday}, ${month} ${day}`;
}

export function formatFullDate(isoDateStr: string, lang: Language): string {
  const [yStr, mStr, dStr] = isoDateStr.split('-');
  const y = Number(yStr);
  const m0 = Number(mStr) - 1;
  const d = Number(dStr);
  if (!y || Number.isNaN(m0) || !d) return isoDateStr;
  const month = getMonthName(m0, lang, lang !== 'ar');
  if (lang === 'ar') return `${d} ${month} ${y}`;
  if (lang === 'zh' || lang === 'ja') return `${y}/${String(m0 + 1).padStart(2, '0')}/${String(d).padStart(2, '0')}`;
  return `${month} ${d}, ${y}`;
}

export function getCycleLabel(cycle: BillingCycle, lang: Language): string {
  const t = getTranslations(lang);
  if (cycle === 'monthly') return t.cycleMonthly;
  if (cycle === 'quarterly') return t.cycleQuarterly;
  if (cycle === 'semi_annual') return t.cycleSemiAnnual;
  if (cycle === 'yearly') return t.cycleYearly;
  if (cycle === 'prepaid') return t.cyclePrepaid;
  return t.cycleDebt;
}

export function getDefaultCategoryName(
  categoryId: string,
  fallbackAr: string,
  fallbackEn: string,
  lang: Language
): string {
  const t = getTranslations(lang);
  if (categoryId === 'gaming') return t.catGaming;
  if (categoryId === 'streaming') return t.catStreaming;
  if (categoryId === 'debts') return t.catPayments;
  if (categoryId === 'apps') return t.catApps;
  return lang === 'ar' ? fallbackAr : fallbackEn || fallbackAr;
}

export function getPaymentMethodName(
  pm: Pick<PaymentMethod, 'id' | 'nameAr' | 'nameEn' | 'isDefault'>,
  lang: Language
): string {
  const t = getTranslations(lang);
  if (pm.isDefault) {
    if (pm.id === 'mada') return t.pmMada;
    if (pm.id === 'travel_card') return t.pmTravelCard;
    if (pm.id === 'stc_pay') return t.pmStcPay;
    if (pm.id === 'apple_pay') return t.pmApplePay;
    if (pm.id === 'visa_mastercard') return t.pmVisaMastercard;
  }
  return lang === 'ar' ? pm.nameAr || pm.nameEn : pm.nameEn || pm.nameAr;
}

export const TRANSLATIONS: Record<Language, TranslationDict> = {
  en: EN,
  ar: AR,
  es: ES,
  fr: FR,
  de: DE,
  tr: TR,
  hi: HI,
  id: ID,
  zh: ZH,
  ja: JA,
};

export function getTranslations(lang: Language): TranslationDict {
  return TRANSLATIONS[lang] || EN;
}

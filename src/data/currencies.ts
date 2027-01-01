import type { CurrencyConfig, Language } from '../types';

export const CURRENCIES: CurrencyConfig[] = [
  // Arab & MENA Currencies
  { code: 'SAR', symbolAr: 'ر.س', symbolEn: 'SAR', nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal', rateToUsd: 3.75 },
  { code: 'AED', symbolAr: 'د.إ', symbolEn: 'AED', nameAr: 'درهم إماراتي', nameEn: 'UAE Dirham', rateToUsd: 3.6725 },
  { code: 'KWD', symbolAr: 'د.ك', symbolEn: 'KWD', nameAr: 'دينار كويتي', nameEn: 'Kuwaiti Dinar', rateToUsd: 0.307, decimals: 3 },
  { code: 'QAR', symbolAr: 'ر.ق', symbolEn: 'QAR', nameAr: 'ريال قطري', nameEn: 'Qatari Riyal', rateToUsd: 3.64 },
  { code: 'BHD', symbolAr: 'د.ب', symbolEn: 'BHD', nameAr: 'دينار بحريني', nameEn: 'Bahraini Dinar', rateToUsd: 0.376, decimals: 3 },
  { code: 'OMR', symbolAr: 'ر.ع', symbolEn: 'OMR', nameAr: 'ريال عماني', nameEn: 'Omani Rial', rateToUsd: 0.385, decimals: 3 },
  { code: 'EGP', symbolAr: 'ج.م', symbolEn: 'EGP', nameAr: 'جنيه مصري', nameEn: 'Egyptian Pound', rateToUsd: 49.5 },
  { code: 'JOD', symbolAr: 'د.أ', symbolEn: 'JOD', nameAr: 'دينار أردني', nameEn: 'Jordanian Dinar', rateToUsd: 0.709, decimals: 3 },
  { code: 'MAD', symbolAr: 'د.م', symbolEn: 'MAD', nameAr: 'درهم مغربي', nameEn: 'Moroccan Dirham', rateToUsd: 9.95 },
  { code: 'DZD', symbolAr: 'د.ج', symbolEn: 'DZD', nameAr: 'دينار جزائري', nameEn: 'Algerian Dinar', rateToUsd: 134.0 },
  { code: 'TND', symbolAr: 'د.ت', symbolEn: 'TND', nameAr: 'دينار تونسي', nameEn: 'Tunisian Dinar', rateToUsd: 3.12, decimals: 3 },
  { code: 'IQD', symbolAr: 'د.ع', symbolEn: 'IQD', nameAr: 'دينار عراقي', nameEn: 'Iraqi Dinar', rateToUsd: 1310.0, decimals: 0 },

  // Major Global Currencies
  { code: 'USD', symbolAr: '$', symbolEn: 'USD', nameAr: 'دولار أمريكي', nameEn: 'US Dollar', rateToUsd: 1.0 },
  { code: 'EUR', symbolAr: '€', symbolEn: 'EUR', nameAr: 'يورو', nameEn: 'Euro', rateToUsd: 0.92 },
  { code: 'GBP', symbolAr: '£', symbolEn: 'GBP', nameAr: 'جنيه إسترليني', nameEn: 'British Pound', rateToUsd: 0.79 },
  { code: 'JPY', symbolAr: '¥', symbolEn: 'JPY', nameAr: 'ين ياباني', nameEn: 'Japanese Yen', rateToUsd: 154.0, decimals: 0 },
  { code: 'CNY', symbolAr: '¥', symbolEn: 'CNY', nameAr: 'يوان صيني', nameEn: 'Chinese Yuan', rateToUsd: 7.25 },
  { code: 'KRW', symbolAr: '₩', symbolEn: 'KRW', nameAr: 'وون كوري', nameEn: 'South Korean Won', rateToUsd: 1390.0, decimals: 0 },
  { code: 'INR', symbolAr: '₹', symbolEn: 'INR', nameAr: 'روبية هندية', nameEn: 'Indian Rupee', rateToUsd: 84.5 },
  { code: 'PKR', symbolAr: 'Rs', symbolEn: 'PKR', nameAr: 'روبية باكستانية', nameEn: 'Pakistani Rupee', rateToUsd: 278.0 },
  { code: 'TRY', symbolAr: '₺', symbolEn: 'TRY', nameAr: 'ليرة تركية', nameEn: 'Turkish Lira', rateToUsd: 34.8 },
  { code: 'CAD', symbolAr: 'C$', symbolEn: 'CAD', nameAr: 'دولار كندي', nameEn: 'Canadian Dollar', rateToUsd: 1.4 },
  { code: 'AUD', symbolAr: 'A$', symbolEn: 'AUD', nameAr: 'دولار أسترالي', nameEn: 'Australian Dollar', rateToUsd: 1.54 },
  { code: 'CHF', symbolAr: 'CHF', symbolEn: 'CHF', nameAr: 'فرنك سويسري', nameEn: 'Swiss Franc', rateToUsd: 0.88 },
  { code: 'SEK', symbolAr: 'kr', symbolEn: 'SEK', nameAr: 'كرونة سويدية', nameEn: 'Swedish Krona', rateToUsd: 10.8 },
  { code: 'NOK', symbolAr: 'kr', symbolEn: 'NOK', nameAr: 'كرونة نرويجية', nameEn: 'Norwegian Krone', rateToUsd: 11.0 },
  { code: 'DKK', symbolAr: 'kr', symbolEn: 'DKK', nameAr: 'كرونة دنماركية', nameEn: 'Danish Krone', rateToUsd: 6.88 },
  { code: 'BRL', symbolAr: 'R$', symbolEn: 'BRL', nameAr: 'ريال برازيلي', nameEn: 'Brazilian Real', rateToUsd: 5.8 },
  { code: 'MXN', symbolAr: 'MX$', symbolEn: 'MXN', nameAr: 'بيزو مكسيكي', nameEn: 'Mexican Peso', rateToUsd: 20.1 },
  { code: 'RUB', symbolAr: '₽', symbolEn: 'RUB', nameAr: 'روبل روسي', nameEn: 'Russian Ruble', rateToUsd: 97.0 },
  { code: 'ZAR', symbolAr: 'R', symbolEn: 'ZAR', nameAr: 'راند جنوب أفريقي', nameEn: 'South African Rand', rateToUsd: 18.1 },
  { code: 'SGD', symbolAr: 'S$', symbolEn: 'SGD', nameAr: 'دولار سنغافوري', nameEn: 'Singapore Dollar', rateToUsd: 1.34 },
  { code: 'HKD', symbolAr: 'HK$', symbolEn: 'HKD', nameAr: 'دولار هونغ كونغ', nameEn: 'Hong Kong Dollar', rateToUsd: 7.78 },
  { code: 'MYR', symbolAr: 'RM', symbolEn: 'MYR', nameAr: 'رينغيت ماليزي', nameEn: 'Malaysian Ringgit', rateToUsd: 4.44 },
  { code: 'IDR', symbolAr: 'Rp', symbolEn: 'IDR', nameAr: 'روبية إندونيسية', nameEn: 'Indonesian Rupiah', rateToUsd: 15850.0, decimals: 0 },
  { code: 'THB', symbolAr: '฿', symbolEn: 'THB', nameAr: 'بات تايلندي', nameEn: 'Thai Baht', rateToUsd: 34.5 },
  { code: 'PHP', symbolAr: '₱', symbolEn: 'PHP', nameAr: 'بيزو فلبيني', nameEn: 'Philippine Peso', rateToUsd: 58.5 },
  { code: 'VND', symbolAr: '₫', symbolEn: 'VND', nameAr: 'دونغ فيتنامي', nameEn: 'Vietnamese Dong', rateToUsd: 25400.0, decimals: 0 },
  { code: 'PLN', symbolAr: 'zł', symbolEn: 'PLN', nameAr: 'زلوتي بولندي', nameEn: 'Polish Zloty', rateToUsd: 4.05 },
  { code: 'NZD', symbolAr: 'NZ$', symbolEn: 'NZD', nameAr: 'دولار نيوزيلندي', nameEn: 'New Zealand Dollar', rateToUsd: 1.69 },
];

export function getCurrencyConfig(code: string): CurrencyConfig {
  return CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
}

export function getCurrencySymbol(code: string, lang: Language): string {
  const cfg = getCurrencyConfig(code);
  return lang === 'ar' ? cfg.symbolAr : cfg.symbolEn;
}

export function getRateToUsd(
  code: string,
  usdToSarRate = 3.75,
  customRates?: Record<string, number>
): number {
  if (code === 'USD') return 1;
  if (customRates && typeof customRates[code] === 'number' && customRates[code] > 0) {
    return customRates[code];
  }
  if (code === 'SAR' && usdToSarRate > 0) return usdToSarRate;
  return getCurrencyConfig(code).rateToUsd;
}

/**
 * Returns how many units of `baseCode` equal 1 unit of `fromCode`.
 * Example: getCrossRate('USD', 'SAR', 3.75) => 3.75
 */
export function getCrossRate(
  fromCode: string,
  baseCode: string,
  usdToSarRate = 3.75,
  customRates?: Record<string, number>
): number {
  if (fromCode === baseCode) return 1;
  const fromPerUsd = getRateToUsd(fromCode, usdToSarRate, customRates);
  const basePerUsd = getRateToUsd(baseCode, usdToSarRate, customRates);
  if (!fromPerUsd || !basePerUsd) return 1;
  return basePerUsd / fromPerUsd;
}

/**
 * Computes the updated USD-pivot `customRates` (and `usdToSarRate` when SAR changes)
 * when the user edits: `1 <foreignCode> = <unitsInBase> <baseCode>`.
 */
export function computeUpdatedRatesForPair(params: {
  foreignCode: string;
  baseCode: string;
  unitsInBase: number;
  currentUsdToSarRate: number;
  currentCustomRates?: Record<string, number>;
}): { customRates: Record<string, number>; usdToSarRate: number } {
  const {
    foreignCode,
    baseCode,
    unitsInBase,
    currentUsdToSarRate,
    currentCustomRates,
  } = params;
  const nextCustom: Record<string, number> = { ...(currentCustomRates || {}) };
  let nextUsdToSar = currentUsdToSarRate;

  if (!Number.isFinite(unitsInBase) || unitsInBase <= 0 || foreignCode === baseCode) {
    return { customRates: nextCustom, usdToSarRate: nextUsdToSar };
  }

  if (foreignCode === 'USD') {
    // 1 USD = unitsInBase <baseCode> => rateToUsd(baseCode) = unitsInBase
    const clean = Number(unitsInBase.toFixed(6));
    nextCustom[baseCode] = clean;
    if (baseCode === 'SAR') {
      nextUsdToSar = clean;
    }
  } else {
    // 1 foreign = unitsInBase base => basePerUsd / foreignPerUsd = unitsInBase
    // => foreignPerUsd = basePerUsd / unitsInBase
    const basePerUsd = getRateToUsd(baseCode, currentUsdToSarRate, nextCustom);
    const nextForeignPerUsd = Number((basePerUsd / unitsInBase).toFixed(6));
    if (Number.isFinite(nextForeignPerUsd) && nextForeignPerUsd > 0) {
      nextCustom[foreignCode] = nextForeignPerUsd;
      if (foreignCode === 'SAR') {
        nextUsdToSar = nextForeignPerUsd;
      }
    }
  }

  return { customRates: nextCustom, usdToSarRate: nextUsdToSar };
}

export function searchCurrencies(query: string): CurrencyConfig[] {
  const q = query.trim().toLowerCase();
  if (!q) return CURRENCIES;
  return CURRENCIES.filter(
    (c) =>
      c.code.toLowerCase().includes(q) ||
      c.nameEn.toLowerCase().includes(q) ||
      c.nameAr.includes(q) ||
      c.symbolAr.toLowerCase().includes(q) ||
      c.symbolEn.toLowerCase().includes(q)
  );
}

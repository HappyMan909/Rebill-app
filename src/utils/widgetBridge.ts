import { Capacitor, registerPlugin } from '@capacitor/core';
import { resolveBrand } from '../data/brands';
import { getCategoryTheme } from '../data/palette';
import type {
  AccentPreset,
  AppSettings,
  AppState,
  CategoryColorKey,
  Language,
  WidgetOpacityPreset,
  WidgetSettings,
} from '../types';
import {
  calculateHeroMetrics,
  calculateInsights,
  convertCurrencyValue,
  daysBetweenIso,
  getActivePrepaidEntries,
  getItemDisplayAmount,
  getMonthOccurrences,
  getTodayIso,
  getUpcomingEntries,
  isInstallmentCycle,
  isItemActive,
  resolveItemPaymentMethod,
  round2,
} from './calculations';
import {
  formatAmount,
  formatDayMonth,
  formatMoney,
  getCurrencyConfig,
  getCurrencySymbol,
  getDefaultCategoryName,
  getMonthName,
  getPaymentMethodName,
  getTranslations,
  isRtlLanguage,
} from './i18n';

export const PRIVACY_MASK = '•••';

export function createDefaultWidgetSettings(): WidgetSettings {
  return {
    themeStyle: 'follow',
    opacity: 'solid',
    privacyMode: false,
    showMetaTags: true,
  };
}

export function migrateWidgetSettings(raw?: Partial<WidgetSettings>): WidgetSettings {
  const defaults = createDefaultWidgetSettings();
  if (!raw || typeof raw !== 'object') return defaults;

  const themeStyle =
    raw.themeStyle === 'light' || raw.themeStyle === 'dark' || raw.themeStyle === 'follow'
      ? raw.themeStyle
      : defaults.themeStyle;

  const opacity: WidgetOpacityPreset =
    raw.opacity === 'solid' || raw.opacity === 'soft' || raw.opacity === 'translucent'
      ? raw.opacity
      : defaults.opacity;

  return {
    themeStyle,
    opacity,
    privacyMode: typeof raw.privacyMode === 'boolean' ? raw.privacyMode : defaults.privacyMode,
    showMetaTags: typeof raw.showMetaTags === 'boolean' ? raw.showMetaTags : defaults.showMetaTags,
  };
}

export interface WidgetPalette {
  cardBg: string;
  cardSurface: string;
  border: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  accentBg: string;
  accentFg: string;
  progressTrack: string;
  progressFill: string;
  mint: string;
  mintFg: string;
  mintTint: string;
  blue: string;
  blueFg: string;
  blueTint: string;
  coral: string;
  coralFg: string;
  coralTint: string;
  amber: string;
  amberFg: string;
  amberTint: string;
  lavender: string;
  lavenderFg: string;
  lavenderTint: string;
  // Legacy aliases kept for backwards safety
  coralBg: string;
}

export type WidgetUrgencyAccent = 'coral' | 'blue' | 'amber' | 'mint' | 'lavender';

export interface WidgetRenewalRow {
  id: string;
  name: string;
  short: string;
  brandLogoAsset: string; // e.g. "public/brands/googleone.png" or ""
  customEmoji: string;
  brandColor: string;
  brandTextColor: string;
  accentKey: WidgetUrgencyAccent;
  amountFormatted: string;
  dueDateFormatted: string;
  countdownLabel: string;
  daysUntil: number;
  categoryName: string;
  paymentMethod: string;
  metaTag: string;
  isPaid: boolean;
  isOverdue: boolean;
}

export interface WidgetCategoryRow {
  id: string;
  name: string;
  icon: string;
  colorKey: CategoryColorKey;
  swatchLight: string;
  swatchDark: string;
  tintLight: string;
  tintDark: string;
  fgLight: string;
  fgDark: string;
  amountFormatted: string;
  sharePct: number;
  count: number;
}

export interface WidgetInstallmentRow {
  id: string;
  name: string;
  short: string;
  brandLogoAsset: string;
  customEmoji: string;
  kind: 'installment' | 'prepaid';
  colorKey: CategoryColorKey;
  barLight: string;
  barDark: string;
  tintLight: string;
  tintDark: string;
  fgLight: string;
  fgDark: string;
  progressPct: number;
  remainingFormatted: string;
  metaText: string;
}

export interface WidgetSnapshot {
  version: number;
  updatedAt: number;
  lang: Language;
  isRtl: boolean;
  themeMode: 'light' | 'dark' | 'system';
  isDark: boolean;
  accentPreset: AccentPreset;
  opacity: WidgetOpacityPreset;
  privacyMode: boolean;
  showMetaTags: boolean;
  palette: WidgetPalette;
  lightPalette: WidgetPalette;
  darkPalette: WidgetPalette;
  labels: {
    appName: string;
    nextBillTitle: string;
    monthlyPulseTitle: string;
    upcomingAgendaTitle: string;
    categoriesTitle: string;
    installmentsTitle: string;
    monthYearLabel: string;
    paidPctBadge: string;
    remainingSummaryText: string;
    upcomingBillsSummary: string;
    monthlyCostShort: string;
    perMonthUnit: string;
    installmentsRemainingLabel: string;
    noUpcomingText: string;
    noCategoriesText: string;
    noInstallmentsText: string;
    allPaidLabel: string;
    paidOfTotalText: string;
    activeCountLabel: string;
  };
  remainingFormatted: string;
  totalMonthFormatted: string;
  totalMonthCompactNumber: string;
  paidFormatted: string;
  paidCount: number;
  totalCount: number;
  unpaidUpcomingCount: number;
  paidProgressPct: number;
  remainingPct: number;
  allPaid: boolean;
  trueMonthlyNumber: string;
  trueMonthlyFormatted: string;
  yearlyProjectionFormatted: string;
  installmentsTotalRemainingFormatted: string;
  hasInstallments: boolean;
  activeCount: number;
  upcoming: WidgetRenewalRow[];
  categories: WidgetCategoryRow[];
  installments: WidgetInstallmentRow[];
}

export function resolveWidgetPalette(
  isDark: boolean,
  _accentPreset?: AccentPreset
): WidgetPalette {
  if (isDark) {
    // True-Black AMOLED Dark Mode (Rebill Design System)
    return {
      cardBg: '#0D0D0D',
      cardSurface: '#18181B',
      border: '#242424',
      divider: '#1A1A1A',
      textPrimary: '#F5F5F7',
      textSecondary: '#9CA3AF',
      accentBg: '#0B221A',
      accentFg: '#34D399',
      progressTrack: '#18181B',
      progressFill: '#34D399',
      mint: '#34D399',
      mintFg: '#34D399',
      mintTint: '#0B221A',
      blue: '#60A5FA',
      blueFg: '#60A5FA',
      blueTint: '#0F1C2E',
      coral: '#F87171',
      coralFg: '#F87171',
      coralTint: '#261112',
      amber: '#FBBF24',
      amberFg: '#FBBF24',
      amberTint: '#241A09',
      lavender: '#A78BFA',
      lavenderFg: '#A78BFA',
      lavenderTint: '#1B142B',
      coralBg: '#261112',
    };
  }

  // Crisp Light Mode (Rebill Design System)
  return {
    cardBg: '#FFFFFF',
    cardSurface: '#F1F3F5',
    border: '#E5E7EB',
    divider: '#F3F4F6',
    textPrimary: '#111827',
    textSecondary: '#4B5563',
    accentBg: '#ECFDF5',
    accentFg: '#047857',
    progressTrack: '#F1F3F5',
    progressFill: '#10B981',
    mint: '#10B981',
    mintFg: '#047857',
    mintTint: '#ECFDF5',
    blue: '#3B82F6',
    blueFg: '#2563EB',
    blueTint: '#EFF6FF',
    coral: '#EF4444',
    coralFg: '#B91C1C',
    coralTint: '#FEF2F2',
    amber: '#F59E0B',
    amberFg: '#9A5B04',
    amberTint: '#FFFBEB',
    lavender: '#8B5CF6',
    lavenderFg: '#7C3AED',
    lavenderTint: '#F5F3FF',
    coralBg: '#FEF2F2',
  };
}

export function formatCountdownLabel(daysUntil: number, lang: Language): string {
  const t = getTranslations(lang);
  if (daysUntil === 0) return t.today;
  if (daysUntil < 0) return t.widgetOverdueDays(Math.abs(daysUntil));
  if (daysUntil === 1) return t.widgetTomorrow;
  return t.widgetInDays(daysUntil);
}

export function resolveEffectiveWidgetThemeMode(
  settings: AppSettings
): 'light' | 'dark' | 'system' {
  const widgetSettings = migrateWidgetSettings(settings.widgets);
  if (widgetSettings.themeStyle === 'dark') return 'dark';
  if (widgetSettings.themeStyle === 'light') return 'light';
  if (settings.theme === 'dark') return 'dark';
  if (settings.theme === 'light') return 'light';
  return 'system';
}

export function resolveEffectiveWidgetDark(
  settings: AppSettings,
  systemPrefersDark: boolean
): boolean {
  const mode = resolveEffectiveWidgetThemeMode(settings);
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  return systemPrefersDark;
}

function getBrandAssetPath(
  name: string,
  website: string | undefined,
  logoMode: string | undefined
): string {
  if (logoMode === 'custom') return '';
  const resolved = resolveBrand(name, website);
  if (resolved.localLogoUrl && resolved.localLogoUrl.startsWith('/brands/')) {
    return `public${resolved.localLogoUrl}`;
  }
  return '';
}

function formatCompactMoney(
  value: number,
  currencyCode: string,
  lang: Language
): string {
  const rounded = round2(value);
  const decimals = Math.abs(rounded - Math.round(rounded)) < 0.01 ? 0 : 2;
  return formatMoney(rounded, currencyCode, lang, decimals);
}

export function buildWidgetSnapshot(
  state: AppState,
  now: Date = new Date(),
  systemPrefersDark = false
): WidgetSnapshot {
  const { settings, items, paidRecords, categories, paymentMethods = [] } = state;
  const lang = settings.language;
  const t = getTranslations(lang);
  const isRtl = isRtlLanguage(lang);
  const widgetSettings = migrateWidgetSettings(settings.widgets);
  const themeMode = resolveEffectiveWidgetThemeMode(settings);
  const isDark = resolveEffectiveWidgetDark(settings, systemPrefersDark);
  const lightPalette = resolveWidgetPalette(false, settings.accentPreset);
  const darkPalette = resolveWidgetPalette(true, settings.accentPreset);
  const palette = isDark ? darkPalette : lightPalette;

  const y = now.getFullYear();
  const m0 = now.getMonth();
  const currencySym = getCurrencySymbol(settings.currency, lang);
  const currencyCfg = getCurrencyConfig(settings.currency);
  const decimals = currencyCfg.decimals ?? 2;

  const occurrences = getMonthOccurrences(
    items,
    paidRecords,
    y,
    m0,
    'all',
    settings.currency,
    settings.usdToSarRate,
    settings.customRates,
    now
  );
  const hero = calculateHeroMetrics(
    occurrences,
    settings.currency,
    settings.usdToSarRate,
    settings.customRates
  );
  const insights = calculateInsights(
    items,
    y,
    m0,
    settings.currency,
    settings.usdToSarRate,
    categories,
    settings.customRates,
    now
  );

  // Gather unpaid upcoming bills for current month; if fewer than 3 remain, peek into next month
  const currentMonthUpcoming = getUpcomingEntries(
    items,
    paidRecords,
    'all',
    y,
    m0,
    'date',
    true,
    settings.currency,
    settings.usdToSarRate,
    settings.customRates,
    undefined,
    now
  );

  const unpaidUpcomingCount = currentMonthUpcoming.length;

  let combinedUpcoming = [...currentMonthUpcoming];
  if (combinedUpcoming.length < 3) {
    const nextDate = new Date(y, m0 + 1, 1);
    const nextMonthUpcoming = getUpcomingEntries(
      items,
      paidRecords,
      'all',
      nextDate.getFullYear(),
      nextDate.getMonth(),
      'date',
      true,
      settings.currency,
      settings.usdToSarRate,
      settings.customRates,
      undefined,
      now
    );
    const existingKeys = new Set(
      combinedUpcoming.map((e) => `${e.item.id}-${e.nextYear}-${e.nextMonth0}`)
    );
    for (const entry of nextMonthUpcoming) {
      const k = `${entry.item.id}-${entry.nextYear}-${entry.nextMonth0}`;
      if (!existingKeys.has(k)) {
        combinedUpcoming.push(entry);
        existingKeys.add(k);
      }
      if (combinedUpcoming.length >= 4) break;
    }
  }

  const upcomingEntries = combinedUpcoming.slice(0, 4);

  const maskOrMoney = (amount: number): string => {
    if (widgetSettings.privacyMode) return PRIVACY_MASK;
    return formatMoney(amount, settings.currency, lang);
  };

  const maskOrCompactMoney = (amount: number): string => {
    if (widgetSettings.privacyMode) return PRIVACY_MASK;
    return formatCompactMoney(amount, settings.currency, lang);
  };

  const upcoming: WidgetRenewalRow[] = upcomingEntries.map((entry) => {
    const amountInfo = getItemDisplayAmount(
      entry.item,
      settings.currency,
      settings.usdToSarRate,
      settings.customRates
    );
    const cat = categories.find((c) => c.id === entry.item.categoryId);
    const categoryName = cat
      ? getDefaultCategoryName(cat.id, cat.nameAr, cat.nameEn, lang)
      : '';
    const resolvedPm = resolveItemPaymentMethod(entry.item, paymentMethods);
    const paymentMethod = resolvedPm
      ? getPaymentMethodName(resolvedPm, lang)
      : entry.item.paymentMethod || '';
    const metaTag = widgetSettings.showMetaTags
      ? paymentMethod || categoryName
      : '';

    const resolvedBrand = resolveBrand(entry.item.name, entry.item.website);
    const shortRaw =
      entry.item.brandShort ||
      resolvedBrand.short ||
      entry.item.name.trim().slice(0, 2).toUpperCase() ||
      'R';

    const accentKey: WidgetUrgencyAccent =
      entry.daysUntil <= 3
        ? 'coral'
        : entry.daysUntil <= 10
        ? 'blue'
        : 'amber';

    return {
      id: entry.item.id,
      name: entry.item.name,
      short: shortRaw.slice(0, 2),
      brandLogoAsset: getBrandAssetPath(
        entry.item.name,
        entry.item.website,
        entry.item.logoMode
      ),
      customEmoji:
        entry.item.logoMode === 'custom' && entry.item.customBadge?.emoji
          ? entry.item.customBadge.emoji
          : '',
      brandColor:
        entry.item.customBadge?.bgColor ||
        entry.item.brandColor ||
        resolvedBrand.bgColor ||
        palette.coralTint,
      brandTextColor:
        entry.item.customBadge?.textColor ||
        entry.item.brandTextColor ||
        resolvedBrand.textColor ||
        palette.coralFg,
      accentKey,
      amountFormatted: maskOrMoney(amountInfo.convertedAmount),
      dueDateFormatted: formatDayMonth(
        entry.nextYear,
        entry.nextMonth0,
        entry.nextDay,
        lang,
        false
      ),
      countdownLabel: formatCountdownLabel(entry.daysUntil, lang),
      daysUntil: entry.daysUntil,
      categoryName,
      paymentMethod,
      metaTag,
      isPaid: entry.isPaid,
      isOverdue: entry.daysUntil < 0 && !entry.isPaid,
    };
  });

  // Top 4 categories for Widget 4 (Categories & Spending Breakdown)
  const categoryRows: WidgetCategoryRow[] = insights.categoryBreakdown
    .slice(0, 4)
    .map((entry) => {
      const theme = getCategoryTheme(entry.category.color);
      return {
        id: entry.category.id,
        name: getDefaultCategoryName(
          entry.category.id,
          entry.category.nameAr,
          entry.category.nameEn,
          lang
        ),
        icon: entry.category.icon || 'layers',
        colorKey: entry.category.color,
        swatchLight: theme.swatch,
        swatchDark: theme.swatchDark,
        tintLight: theme.lightTintBg,
        tintDark: theme.darkTintBg,
        fgLight: theme.lightTintText,
        fgDark: theme.darkTintText,
        amountFormatted: maskOrMoney(entry.monthlyTotal),
        sharePct: entry.sharePct,
        count: entry.count,
      };
    });

  // Active Installments & Active Prepaid Plans for Widget 5 (up to 3 rows)
  const installmentColors: CategoryColorKey[] = ['mint', 'lavender', 'butter'];
  const rawInstallments: Array<{
    row: WidgetInstallmentRow;
    remainingVal: number;
    sortWeight: number;
  }> = [];

  for (const item of items) {
    if (!isInstallmentCycle(item.cycle)) continue;
    if (!isItemActive(item, now)) continue;

    const rawTotalDebt =
      item.totalDebtAmount && item.totalDebtAmount > 0
        ? item.totalDebtAmount
        : item.amount * (item.totalInstallments || 1);
    const rawPaidDebt = Math.min(rawTotalDebt, Math.max(0, item.paidDebtAmount ?? 0));
    const totalDebt = convertCurrencyValue(
      rawTotalDebt,
      item.currency,
      settings.currency,
      settings.usdToSarRate,
      settings.customRates
    );
    const paidDebt = convertCurrencyValue(
      rawPaidDebt,
      item.currency,
      settings.currency,
      settings.usdToSarRate,
      settings.customRates
    );
    const remDebt = Math.max(0, round2(totalDebt - paidDebt));
    const pct =
      totalDebt > 0
        ? Math.min(100, Math.max(0, Math.round((paidDebt / totalDebt) * 100)))
        : item.totalInstallments && item.totalInstallments > 0
        ? Math.min(
            100,
            Math.round(((item.paidInstallments ?? 0) / item.totalInstallments) * 100)
          )
        : 0;

    const idx = rawInstallments.length % installmentColors.length;
    const cat = categories.find((c) => c.id === item.categoryId);
    const colorKey: CategoryColorKey =
      rawInstallments.length < installmentColors.length
        ? installmentColors[idx]
        : cat?.color || 'mint';
    const token = getCategoryTheme(colorKey);
    const resolvedBrand = resolveBrand(item.name, item.website);
    const remFormatted = maskOrCompactMoney(remDebt);

    rawInstallments.push({
      remainingVal: remDebt,
      sortWeight: 0,
      row: {
        id: item.id,
        name: item.name,
        short: (item.brandShort || resolvedBrand.short || item.name.slice(0, 2)).slice(0, 2),
        brandLogoAsset: getBrandAssetPath(item.name, item.website, item.logoMode),
        customEmoji:
          item.logoMode === 'custom' && item.customBadge?.emoji
            ? item.customBadge.emoji
            : '',
        kind: 'installment',
        colorKey,
        barLight: token.swatch,
        barDark: token.swatchDark,
        tintLight: token.lightTintBg,
        tintDark: token.darkTintBg,
        fgLight: token.lightTintText,
        fgDark: token.darkTintText,
        progressPct: pct,
        remainingFormatted: remFormatted,
        metaText: `${pct}% · ${remFormatted}`,
      },
    });
  }

  // Also include active prepaid passes so Widget 5 tracks both installments & prepaid plans
  const activePrepaids = getActivePrepaidEntries(items, undefined, undefined, now);
  const todayIso = getTodayIso(now);
  for (const prepaid of activePrepaids) {
    const totalDays = Math.max(1, daysBetweenIso(prepaid.startDate, prepaid.endDate));
    const elapsedDays = Math.max(0, Math.min(totalDays, daysBetweenIso(prepaid.startDate, todayIso)));
    const pct = Math.min(100, Math.max(5, Math.round((elapsedDays / totalDays) * 100)));
    const totalConverted = getItemDisplayAmount(
      prepaid.item,
      settings.currency,
      settings.usdToSarRate,
      settings.customRates
    ).convertedAmount;
    const proratedRem = Math.max(
      0,
      round2(totalConverted * (prepaid.daysRemaining / totalDays))
    );
    const colorKey: CategoryColorKey = 'butter';
    const token = getCategoryTheme(colorKey);
    const resolvedBrand = resolveBrand(prepaid.item.name, prepaid.item.website);
    const remFormatted = maskOrCompactMoney(proratedRem);

    rawInstallments.push({
      remainingVal: proratedRem,
      sortWeight: 1,
      row: {
        id: prepaid.item.id,
        name: prepaid.item.name,
        short: (
          prepaid.item.brandShort ||
          resolvedBrand.short ||
          prepaid.item.name.slice(0, 2)
        ).slice(0, 2),
        brandLogoAsset: getBrandAssetPath(
          prepaid.item.name,
          prepaid.item.website,
          prepaid.item.logoMode
        ),
        customEmoji:
          prepaid.item.logoMode === 'custom' && prepaid.item.customBadge?.emoji
            ? prepaid.item.customBadge.emoji
            : '',
        kind: 'prepaid',
        colorKey,
        barLight: token.swatch,
        barDark: token.swatchDark,
        tintLight: token.lightTintBg,
        tintDark: token.darkTintBg,
        fgLight: token.lightTintText,
        fgDark: token.darkTintText,
        progressPct: pct,
        remainingFormatted: remFormatted,
        metaText: `${pct}% · ${remFormatted}`,
      },
    });
  }

  rawInstallments.sort(
    (a, b) => a.sortWeight - b.sortWeight || b.remainingVal - a.remainingVal
  );

  // Assign distinct harmonious semantic colors across the top 3 rows (Mint, Lavender, Amber)
  const installments: WidgetInstallmentRow[] = rawInstallments
    .slice(0, 3)
    .map((entry, idx) => {
      const paletteOrder: CategoryColorKey[] = ['mint', 'lavender', 'butter'];
      const chosenKey =
        entry.row.kind === 'prepaid' ? 'butter' : paletteOrder[idx % paletteOrder.length];
      const token = getCategoryTheme(chosenKey);
      return {
        ...entry.row,
        colorKey: chosenKey,
        barLight: token.swatch,
        barDark: token.swatchDark,
        tintLight: token.lightTintBg,
        tintDark: token.darkTintBg,
        fgLight: token.lightTintText,
        fgDark: token.darkTintText,
      };
    });

  const totalPlansRemainingAmount =
    insights.debtCount > 0
      ? insights.debtRemainingAmount
      : rawInstallments.reduce((sum, item) => sum + item.remainingVal, 0);

  const installmentsTotalRemainingFormatted = maskOrCompactMoney(
    totalPlansRemainingAmount
  );

  // Paid progress percentage by monetary amount (matches Stitch Monthly Pulse meter: 40% paid / 60% remaining)
  const paidProgressPct =
    hero.totalMonthAmount > 0
      ? Math.min(100, Math.max(0, Math.round((hero.paidAmount / hero.totalMonthAmount) * 100)))
      : hero.totalCount > 0
      ? Math.min(100, Math.round((hero.paidCount / hero.totalCount) * 100))
      : 0;
  const remainingPct =
    hero.totalMonthAmount > 0 || hero.totalCount > 0
      ? Math.max(0, 100 - paidProgressPct)
      : 0;
  const allPaid = hero.totalCount > 0 && hero.paidCount === hero.totalCount;

  const totalMonthCompactNumber = widgetSettings.privacyMode
    ? PRIVACY_MASK
    : formatAmount(Math.round(hero.totalMonthAmount), 0);

  const trueMonthlyNumber = widgetSettings.privacyMode
    ? PRIVACY_MASK
    : formatAmount(insights.trueMonthlyCost, decimals);

  const monthYearLabel = `${getMonthName(m0, lang, false)} ${y}`;

  return {
    version: 2,
    updatedAt: now.getTime(),
    lang,
    isRtl,
    themeMode,
    isDark,
    accentPreset: settings.accentPreset || 'classic',
    opacity: widgetSettings.opacity,
    privacyMode: widgetSettings.privacyMode,
    showMetaTags: widgetSettings.showMetaTags,
    palette,
    lightPalette,
    darkPalette,
    labels: {
      appName: 'Rebill',
      nextBillTitle: t.widgetNextBillTitle,
      monthlyPulseTitle: t.widgetMonthlyPulseTitle,
      upcomingAgendaTitle: t.widgetUpcomingAgendaTitle,
      categoriesTitle: t.widgetCategoriesTitle,
      installmentsTitle: t.widgetInstallmentsTitle,
      monthYearLabel,
      paidPctBadge: t.widgetPaidPctBadge(paidProgressPct),
      remainingSummaryText: t.widgetRemainingSummary(
        remainingPct,
        maskOrMoney(hero.remainingAmount)
      ),
      upcomingBillsSummary: t.widgetUpcomingBillsSummary(
        currencySym,
        unpaidUpcomingCount
      ),
      monthlyCostShort: t.widgetMonthlyCostShort,
      perMonthUnit: t.widgetPerMonthUnit(currencySym),
      installmentsRemainingLabel: t.widgetRemainingBalanceLabel(
        installmentsTotalRemainingFormatted
      ),
      noUpcomingText:
        hero.totalCount === 0
          ? t.emptyUpcomingWidget
          : allPaid
          ? t.allPaidThisMonth
          : t.noUpcoming,
      noCategoriesText: t.widgetNoCategoriesText,
      noInstallmentsText: t.widgetNoInstallmentsText,
      allPaidLabel: t.allPaidThisMonth,
      paidOfTotalText: t.widgetPaidOfTotal(hero.paidCount, hero.totalCount),
      activeCountLabel: t.widgetActiveCount(insights.activeCount),
    },
    remainingFormatted: maskOrMoney(hero.remainingAmount),
    totalMonthFormatted: maskOrMoney(hero.totalMonthAmount),
    totalMonthCompactNumber,
    paidFormatted: maskOrMoney(hero.paidAmount),
    paidCount: hero.paidCount,
    totalCount: hero.totalCount,
    unpaidUpcomingCount,
    paidProgressPct,
    remainingPct,
    allPaid,
    trueMonthlyNumber,
    trueMonthlyFormatted: maskOrMoney(insights.trueMonthlyCost),
    yearlyProjectionFormatted: maskOrMoney(insights.yearlyProjection),
    installmentsTotalRemainingFormatted,
    hasInstallments: installments.length > 0,
    activeCount: insights.activeCount,
    upcoming,
    categories: categoryRows,
    installments,
  };
}

export interface WidgetBridgeNativePlugin {
  syncWidgets(options: { snapshot: string }): Promise<{ updated: boolean; widgetCount?: number }>;
  getWidgetStatus(): Promise<{ totalActiveWidgets: number }>;
}

export const WidgetBridge = registerPlugin<WidgetBridgeNativePlugin>('WidgetBridge');

export async function syncNativeWidgets(state: AppState): Promise<boolean> {
  const systemPrefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const snapshot = buildWidgetSnapshot(state, new Date(), systemPrefersDark);
  const serialized = JSON.stringify(snapshot);

  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  try {
    const res = await WidgetBridge.syncWidgets({ snapshot: serialized });
    return Boolean(res?.updated);
  } catch {
    return false;
  }
}

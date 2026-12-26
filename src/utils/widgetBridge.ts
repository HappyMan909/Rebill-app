import { Capacitor, registerPlugin } from '@capacitor/core';
import type {
  AccentPreset,
  AppSettings,
  AppState,
  Language,
  WidgetOpacityPreset,
  WidgetSettings,
} from '../types';
import {
  calculateHeroMetrics,
  calculateInsights,
  getItemDisplayAmount,
  getMonthOccurrences,
  getUpcomingEntries,
} from './calculations';
import {
  formatDayMonth,
  formatMoney,
  getDefaultCategoryName,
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
  textPrimary: string;
  textSecondary: string;
  accentBg: string;
  accentFg: string;
  progressTrack: string;
  progressFill: string;
  coralBg: string;
  coralFg: string;
}

export interface WidgetRenewalRow {
  id: string;
  name: string;
  short: string;
  brandColor: string;
  brandTextColor: string;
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

export interface WidgetSnapshot {
  version: number;
  updatedAt: number;
  lang: Language;
  isRtl: boolean;
  isDark: boolean;
  accentPreset: AccentPreset;
  opacity: WidgetOpacityPreset;
  privacyMode: boolean;
  showMetaTags: boolean;
  palette: WidgetPalette;
  labels: {
    appName: string;
    remainingTitle: string;
    allPaidLabel: string;
    paidOfTotalText: string;
    nextUpTitle: string;
    noUpcomingText: string;
    upcomingTitle: string;
    insightsTitle: string;
    trueMonthlyLabel: string;
    paymentsLabel: string;
    activeCountLabel: string;
    dashboardTitle: string;
    addButtonLabel: string;
    yearlyShortLabel: string;
    paidPctText: string;
  };
  remainingFormatted: string;
  totalMonthFormatted: string;
  paidFormatted: string;
  paidCount: number;
  totalCount: number;
  paidProgressPct: number;
  allPaid: boolean;
  trueMonthlyFormatted: string;
  yearlyProjectionFormatted: string;
  debtRemainingFormatted: string;
  debtPaidPct: number;
  debtCount: number;
  hasDebts: boolean;
  activeCount: number;
  upcoming: WidgetRenewalRow[];
}

export function resolveWidgetPalette(
  isDark: boolean,
  accentPreset: AccentPreset
): WidgetPalette {
  const accents: Record<
    AccentPreset,
    {
      lightBg: string;
      lightFg: string;
      lightFill: string;
      darkBg: string;
      darkFg: string;
      darkFill: string;
    }
  > = {
    classic: {
      lightBg: '#C6ECC2',
      lightFg: '#132B12',
      lightFill: '#2E7D32',
      darkBg: '#1A311E',
      darkFg: '#C6ECC2',
      darkFill: '#8DD988',
    },
    ocean: {
      lightBg: '#CBE3FF',
      lightFg: '#102845',
      lightFill: '#2563EB',
      darkBg: '#162B45',
      darkFg: '#CBE3FF',
      darkFill: '#7BB6FF',
    },
    sage: {
      lightBg: '#D5E8D4',
      lightFg: '#1D3520',
      lightFill: '#3D7A47',
      darkBg: '#203324',
      darkFg: '#CDE3CC',
      darkFill: '#92C794',
    },
    terracotta: {
      lightBg: '#FCD7C2',
      lightFg: '#3D1C0B',
      lightFill: '#C25B28',
      darkBg: '#3C2217',
      darkFg: '#FCD7C2',
      darkFill: '#F5A67D',
    },
    mono: {
      lightBg: '#141413',
      lightFg: '#FFFFFF',
      lightFill: '#141413',
      darkBg: '#F5F5F2',
      darkFg: '#141413',
      darkFill: '#F5F5F2',
    },
  };

  const a = accents[accentPreset] || accents.classic;

  if (isDark) {
    return {
      cardBg: '#1C1C1B',
      cardSurface: '#262624',
      border: '#32322F',
      textPrimary: '#F5F5F2',
      textSecondary: '#A8A8A2',
      accentBg: a.darkBg,
      accentFg: a.darkFg,
      progressTrack: '#30302D',
      progressFill: a.darkFill,
      coralBg: '#3A1E1E',
      coralFg: '#FF9E9A',
    };
  }

  return {
    cardBg: '#FFFFFF',
    cardSurface: '#F3F3F0',
    border: '#E5E5DF',
    textPrimary: '#141413',
    textSecondary: '#666660',
    accentBg: a.lightBg,
    accentFg: a.lightFg,
    progressTrack: '#E6E6E0',
    progressFill: a.lightFill,
    coralBg: '#FDE8E7',
    coralFg: '#B84744',
  };
}

export function formatCountdownLabel(daysUntil: number, lang: Language): string {
  const t = getTranslations(lang);
  if (daysUntil === 0) return t.today;
  if (daysUntil < 0) return t.widgetOverdueDays(Math.abs(daysUntil));
  if (daysUntil === 1) return t.widgetTomorrow;
  return t.widgetInDays(daysUntil);
}

export function resolveEffectiveWidgetDark(
  settings: AppSettings,
  systemPrefersDark: boolean
): boolean {
  const widgetSettings = migrateWidgetSettings(settings.widgets);
  if (widgetSettings.themeStyle === 'dark') return true;
  if (widgetSettings.themeStyle === 'light') return false;
  if (settings.theme === 'dark') return true;
  if (settings.theme === 'light') return false;
  return systemPrefersDark;
}

export function buildWidgetSnapshot(
  state: AppState,
  now: Date = new Date(),
  systemPrefersDark = false
): WidgetSnapshot {
  const { settings, items, paidRecords, categories } = state;
  const lang = settings.language;
  const t = getTranslations(lang);
  const isRtl = isRtlLanguage(lang);
  const widgetSettings = migrateWidgetSettings(settings.widgets);
  const isDark = resolveEffectiveWidgetDark(settings, systemPrefersDark);
  const palette = resolveWidgetPalette(isDark, settings.accentPreset || 'classic');

  const y = now.getFullYear();
  const m0 = now.getMonth();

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

  // Upcoming unpaid recurring/installment bills (up to 4, excluding already-paid prepaid & expired items)
  const upcomingEntries = getUpcomingEntries(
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
  ).slice(0, 4);

  const maskOrMoney = (amount: number): string => {
    if (widgetSettings.privacyMode) return PRIVACY_MASK;
    return formatMoney(amount, settings.currency, lang);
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
    const paymentMethod = entry.item.paymentMethod || '';
    const metaTag = widgetSettings.showMetaTags
      ? paymentMethod || categoryName
      : '';

    const shortRaw =
      entry.item.brandShort ||
      entry.item.name.trim().slice(0, 2).toUpperCase() ||
      'R';

    return {
      id: entry.item.id,
      name: entry.item.name,
      short: shortRaw.slice(0, 2),
      brandColor: entry.item.customBadge?.bgColor || entry.item.brandColor || palette.accentBg,
      brandTextColor:
        entry.item.customBadge?.textColor || entry.item.brandTextColor || palette.accentFg,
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

  const paidProgressPct =
    hero.totalCount > 0
      ? Math.min(100, Math.round((hero.paidCount / hero.totalCount) * 100))
      : 0;
  const allPaid = hero.totalCount > 0 && hero.paidCount === hero.totalCount;

  const paidOfTotalText = t.widgetPaidOfTotal(hero.paidCount, hero.totalCount);

  const activeCountLabel = t.widgetActiveCount(insights.activeCount);

  return {
    version: 1,
    updatedAt: now.getTime(),
    lang,
    isRtl,
    isDark,
    accentPreset: settings.accentPreset || 'classic',
    opacity: widgetSettings.opacity,
    privacyMode: widgetSettings.privacyMode,
    showMetaTags: widgetSettings.showMetaTags,
    palette,
    labels: {
      appName: 'Rebill',
      remainingTitle: t.remainingThisMonth,
      allPaidLabel: t.allPaidThisMonth,
      paidOfTotalText,
      nextUpTitle: t.widgetNextUpTitle,
      noUpcomingText:
        hero.totalCount === 0
          ? t.emptyUpcomingWidget
          : allPaid
          ? t.allPaidThisMonth
          : t.noUpcoming,
      upcomingTitle: t.widgetUpcomingTitle,
      insightsTitle: t.widgetInsightsTitle,
      trueMonthlyLabel: t.trueMonthlyCost,
      paymentsLabel: t.paymentsProgress,
      activeCountLabel,
      dashboardTitle: t.widgetDashboardTitle,
      addButtonLabel: '+',
      yearlyShortLabel: `${t.yearlyProjection}: ${maskOrMoney(insights.yearlyProjection)}`,
      paidPctText: insights.debtCount > 0 ? t.paidPctLabel(insights.debtPaidPct) : t.noPaymentsYet,
    },
    remainingFormatted: maskOrMoney(hero.remainingAmount),
    totalMonthFormatted: maskOrMoney(hero.totalMonthAmount),
    paidFormatted: maskOrMoney(hero.paidAmount),
    paidCount: hero.paidCount,
    totalCount: hero.totalCount,
    paidProgressPct,
    allPaid,
    trueMonthlyFormatted: maskOrMoney(insights.trueMonthlyCost),
    yearlyProjectionFormatted: maskOrMoney(insights.yearlyProjection),
    debtRemainingFormatted: maskOrMoney(insights.debtRemainingAmount),
    debtPaidPct: insights.debtPaidPct,
    debtCount: insights.debtCount,
    hasDebts: insights.debtCount > 0,
    activeCount: insights.activeCount,
    upcoming,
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

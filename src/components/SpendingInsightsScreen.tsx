import React, { useMemo, useState } from 'react';
import { CATEGORY_THEME_MAP } from '../data/seed';
import type { Category, Language, PaidRecords, SubscriptionItem } from '../types';
import {
  calculateHeroMetrics,
  calculateInsights,
  getMonthOccurrences,
} from '../utils/calculations';
import { hapticLight } from '../utils/haptics';
import {
  formatAmount,
  formatMoney,
  getCurrencySymbol,
  getCycleLabel,
  getDefaultCategoryName,
  getMonthName,
  getMonthNames,
  getTranslations,
  isRtlLanguage,
} from '../utils/i18n';
import { AppIcon } from './AppIcon';
import { BrandLogo } from './BrandLogo';

interface SpendingInsightsScreenProps {
  items: SubscriptionItem[];
  categories: Category[];
  paidRecords: PaidRecords;
  lang: Language;
  currency: string;
  usdToSarRate: number;
  customRates?: Record<string, number>;
  monthlyBudget?: number;
  onEditItem: (item: SubscriptionItem) => void;
  onOpenPdfExport: () => void;
}

export const SpendingInsightsScreen: React.FC<SpendingInsightsScreenProps> = ({
  items,
  categories,
  paidRecords,
  lang,
  currency,
  usdToSarRate,
  customRates,
  monthlyBudget,
  onEditItem,
  onOpenPdfExport,
}) => {
  const t = getTranslations(lang);
  const isRtl = isRtlLanguage(lang);
  const now = new Date();
  const [refYear, setRefYear] = useState(now.getFullYear());
  const [refMonth0, setRefMonth0] = useState(now.getMonth());
  const [showMonthMenu, setShowMonthMenu] = useState(false);
  const [activeBarIdx, setActiveBarIdx] = useState(5);

  const insights = useMemo(
    () =>
      calculateInsights(
        items,
        refYear,
        refMonth0,
        currency,
        usdToSarRate,
        categories,
        customRates
      ),
    [items, refYear, refMonth0, currency, usdToSarRate, categories, customRates]
  );

  // This Month Paid vs Remaining Status
  const monthStatus = useMemo(() => {
    const occs = getMonthOccurrences(
      items,
      paidRecords,
      refYear,
      refMonth0,
      'all',
      currency,
      usdToSarRate,
      customRates
    );
    const metrics = calculateHeroMetrics(occs, currency, usdToSarRate, customRates);
    const paidPct =
      metrics.totalMonthAmount > 0
        ? Math.min(100, Math.round((metrics.paidAmount / metrics.totalMonthAmount) * 100))
        : 0;
    return { ...metrics, paidPct };
  }, [items, paidRecords, refYear, refMonth0, currency, usdToSarRate, customRates]);

  const hasAnyRhythmSpend = useMemo(
    () => insights.rhythm.some((r) => r.total > 0),
    [insights.rhythm]
  );

  const maxBarValue = useMemo(
    () => Math.max(...insights.rhythm.map((r) => r.total), 1),
    [insights.rhythm]
  );

  const shortMonths = useMemo(() => getMonthNames(lang, true), [lang]);
  const activePoint =
    insights.rhythm[activeBarIdx] || insights.rhythm[insights.rhythm.length - 1];
  const sym = getCurrencySymbol(currency, lang);

  // Optional Monthly Budget calculation
  const budgetPct =
    monthlyBudget && monthlyBudget > 0
      ? Math.round((insights.trueMonthlyCost / monthlyBudget) * 100)
      : null;

  return (
    <div className="min-h-screen max-w-md mx-auto px-5 pt-safe-top pb-safe-nav flex flex-col gap-5">
      {/* Header with Export PDF + Month/Year Selector */}
      <header className="relative flex items-center justify-between gap-2">
        <h1 className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface">
          {t.insightsTitle}
        </h1>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenPdfExport}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] px-3.5 py-2 shadow-sm active:scale-95 transition-transform"
          >
            <AppIcon name="picture_as_pdf" size={16} />
            <span className="font-label text-[12px] font-semibold whitespace-nowrap">
              {t.exportPdfBtn}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setShowMonthMenu((v) => !v);
            }}
            className="inline-flex items-center justify-center gap-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-border px-3 py-2 shadow-sm"
          >
            <span className="font-label text-label-md whitespace-nowrap">
              {getMonthName(refMonth0, lang, true)}{' '}
              <span className="font-num tabular-nums">{refYear}</span>
            </span>
            <AppIcon
              name="expand_more"
              size={16}
              className={`text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform ${
                showMonthMenu ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* Month/Year Popover */}
        {showMonthMenu && (
          <div className="animate-popover-enter absolute top-12 end-0 z-30 w-64 rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-3 shadow-rema-popover dark:shadow-rema-popover-dark border border-light-outline-variant dark:border-dark-border">
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={() => setRefYear((y) => y - 1)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-card-low inline-flex items-center justify-center"
              >
                <AppIcon name={isRtl ? 'chevron_right' : 'chevron_left'} size={16} />
              </button>
              <span className="font-headline font-num text-title-md tabular-nums">
                {refYear}
              </span>
              <button
                type="button"
                onClick={() => setRefYear((y) => y + 1)}
                className="w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-card-low inline-flex items-center justify-center"
              >
                <AppIcon name={isRtl ? 'chevron_left' : 'chevron_right'} size={16} />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {shortMonths.map((mName, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setRefMonth0(idx);
                    setActiveBarIdx(5);
                    setShowMonthMenu(false);
                  }}
                  className={`py-1.5 rounded-lg font-label text-[12px] transition-colors truncate ${
                    idx === refMonth0
                      ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413]'
                      : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  {mName}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Analytics Stack */}
      <main className="flex flex-col gap-4">
        {insights.activeCount === 0 && (
          <div className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-4 border border-light-outline-variant/60 dark:border-dark-border shadow-sm flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl accent-pill inline-flex items-center justify-center shrink-0">
              <AppIcon name="insights" size={19} />
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.emptyInsightsHint}
            </p>
          </div>
        )}

        {/* 1. True Monthly Cost + Yearly Projection + Optional Budget */}
        <article className="rounded-2xl bg-mint text-on-mint dark:bg-dark-mint dark:text-dark-on-mint p-5 shadow-sm flex flex-col gap-3.5 border border-transparent dark:border-dark-on-mint/15">
          <header className="flex items-start justify-between gap-2">
            <div>
              <p className="font-label text-label-md">{t.trueMonthlyCost}</p>
              <h2 className="font-display font-num text-display-lg-mobile tabular-nums mt-1">
                {formatMoney(insights.trueMonthlyCost, currency, lang)}
              </h2>
              <p className="font-body text-[12px] mt-1 opacity-85">
                {t.yearlyProjection}:{' '}
                <strong className="font-num tabular-nums">
                  {formatMoney(insights.yearlyProjection, currency, lang)}
                </strong>
              </p>
            </div>
            <span
              className="w-10 h-10 rounded-full bg-on-mint/10 dark:bg-dark-on-mint/15 inline-flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <AppIcon name="account_balance_wallet" size={19} />
            </span>
          </header>

          {/* Split Bar: Monthly vs Amortized Yearly */}
          <div className="flex flex-col gap-2">
            <div className="w-full h-3 rounded-full bg-on-mint/15 dark:bg-dark-on-mint/15 overflow-hidden flex">
              <div
                className="h-full bg-on-mint dark:bg-dark-on-mint rounded-s-full transition-all duration-500"
                style={{ width: `${insights.monthlySharePct}%` }}
              />
              <div
                className="h-full bg-on-mint/45 dark:bg-dark-on-mint/40 rounded-e-full transition-all duration-500"
                style={{ width: `${insights.yearlySharePct}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-label font-semibold tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-on-mint dark:bg-dark-on-mint" />
                {t.monthlyPlans} · {formatMoney(insights.monthlyPlansSum, currency, lang)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-on-mint/45 dark:bg-dark-on-mint/45" />
                {t.yearlyAmortized} · {formatMoney(insights.multiMonthAmortizedSum, currency, lang)}
              </span>
              {insights.prepaidCount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-on-mint/25 dark:bg-dark-on-mint/25" />
                  {t.prepaidAmortizedLabel} ·{' '}
                  {formatMoney(insights.prepaidAmortizedMonthly, currency, lang)}
                </span>
              )}
            </div>
          </div>

          {/* Optional Monthly Budget Usage Indicator */}
          {budgetPct !== null && monthlyBudget && (
            <div className="pt-3 border-t border-on-mint/15 dark:border-dark-on-mint/15 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[12px] font-label font-semibold tabular-nums">
                <span>
                  {t.budgetUsage} ({formatMoney(monthlyBudget, currency, lang)})
                </span>
                <span className={budgetPct > 100 ? 'text-coral dark:text-[#FF9E9B]' : ''}>
                  {budgetPct > 100 ? `${t.overBudget} (${budgetPct}%)` : `${budgetPct}% ${t.ofBudget}`}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-on-mint/15 dark:bg-dark-on-mint/15 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    budgetPct > 100 ? 'bg-coral' : 'bg-on-mint dark:bg-dark-on-mint'
                  }`}
                  style={{ width: `${Math.min(100, budgetPct)}%` }}
                />
              </div>
            </div>
          )}
        </article>

        {/* 2. This Month Status: Paid vs Remaining Progress */}
        <article className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-4 shadow-sm border border-light-outline-variant/60 dark:border-dark-border flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              {t.thisMonthStatus}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full accent-pill font-num text-[11px] font-bold tabular-nums">
              {monthStatus.paidPct}% · {monthStatus.paidCount}/{monthStatus.totalCount}
            </span>
          </div>

          <div className="w-full h-2.5 rounded-full bg-light-surface-container dark:bg-dark-card-low overflow-hidden">
            <div
              className="h-full rounded-full bg-light-primary dark:bg-[#F7F7F5] transition-all duration-500"
              style={{ width: `${monthStatus.paidPct}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-0.5">
            <div className="rounded-xl bg-light-surface-container-low dark:bg-dark-card-low px-3 py-2">
              <p className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.paidLabel}
              </p>
              <p className="font-headline font-num text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
                {formatMoney(monthStatus.paidAmount, currency, lang)}
              </p>
            </div>
            <div className="rounded-xl bg-light-surface-container-low dark:bg-dark-card-low px-3 py-2">
              <p className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.remainingLabel}
              </p>
              <p className="font-headline font-num text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5">
                {formatMoney(monthStatus.remainingAmount, currency, lang)}
              </p>
            </div>
          </div>
        </article>

        {/* 3. Two-Column Bento: Yearly Plans + Payments & Installments Progress */}
        <div className="grid grid-cols-2 gap-3.5">
          <article className="rounded-2xl bg-sky text-on-sky dark:bg-dark-sky dark:text-dark-on-sky p-4 shadow-sm flex flex-col justify-between gap-3 min-h-[140px] border border-transparent dark:border-dark-on-sky/15">
            <header className="flex items-start justify-between gap-1">
              <p className="font-label text-label-md">{t.yearlyTotal}</p>
              <AppIcon name="event_repeat" size={17} />
            </header>
            <div>
              <h2 className="font-headline font-num text-headline-md tabular-nums">
                {formatAmount(insights.yearlyTotal, 2)}
              </h2>
              <p className="font-label text-[11px] font-semibold mt-1 opacity-85">
                {sym} · {t.annualPlansCount(insights.yearlyCount)}
              </p>
            </div>
          </article>

          <article className="rounded-2xl bg-peach text-on-peach dark:bg-dark-peach dark:text-dark-on-peach p-4 shadow-sm flex flex-col justify-between gap-3 min-h-[140px] border border-transparent dark:border-dark-on-peach/15">
            <header className="flex items-start justify-between gap-1">
              <p className="font-label text-label-md">{t.paymentsProgress}</p>
              <AppIcon name="credit_score" size={17} />
            </header>
            {insights.debtCount === 0 ? (
              <p className="font-body text-[12px] opacity-80">{t.noPaymentsYet}</p>
            ) : (
              <div className="flex flex-col gap-2">
                <div>
                  <h2 className="font-headline font-num text-headline-md tabular-nums">
                    {formatAmount(insights.debtRemainingAmount, 0)}
                  </h2>
                  <p className="font-label text-[11px] font-semibold mt-0.5 opacity-90 tabular-nums">
                    {sym} {t.leftLabel} · {t.paidPctLabel(insights.debtPaidPct)}
                  </p>
                </div>
                <div className="w-full h-2 rounded-full bg-on-peach/15 dark:bg-dark-on-peach/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-on-peach dark:bg-dark-on-peach transition-all duration-500"
                    style={{ width: `${insights.debtPaidPct}%` }}
                  />
                </div>
              </div>
            )}
          </article>
        </div>

        {/* 3b. Active Prepaid Passes Summary (Paid Upfront Value + Amortized Monthly) */}
        {insights.prepaidCount > 0 && (
          <article className="rounded-2xl bg-butter text-on-butter dark:bg-dark-butter dark:text-dark-on-butter p-4 shadow-sm flex items-center justify-between gap-3 border border-transparent dark:border-dark-on-butter/15">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <AppIcon name="hourglass_top" size={16} />
                <p className="font-label text-label-md">{t.prepaidSummaryTitle}</p>
              </div>
              <h2 className="font-headline font-num text-headline-md tabular-nums mt-1">
                {formatMoney(insights.prepaidTotalPaid, currency, lang)}
              </h2>
              <p className="font-label text-[11px] font-semibold opacity-85 mt-0.5 tabular-nums">
                {t.prepaidPassesCount(insights.prepaidCount)} ·{' '}
                {formatMoney(insights.prepaidAmortizedMonthly, currency, lang)} {t.perMonthShort}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-on-butter/10 dark:bg-dark-on-butter/15 font-label text-[11px] font-semibold shrink-0">
              {t.paid}
            </span>
          </article>
        )}

        {/* 4. Category Breakdown with Color-Coded Bars */}
        {insights.categoryBreakdown.length > 0 && (
          <article className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-4 shadow-sm border border-light-outline-variant/60 dark:border-dark-border flex flex-col gap-3">
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              {t.categoryBreakdown}
            </h2>
            <div className="flex flex-col gap-3">
              {insights.categoryBreakdown.map((entry) => {
                const theme =
                  CATEGORY_THEME_MAP[entry.category.color] || CATEGORY_THEME_MAP.mint;
                const name = getDefaultCategoryName(
                  entry.category.id,
                  entry.category.nameAr,
                  entry.category.nameEn,
                  lang
                );
                return (
                  <div key={entry.category.id} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-black/10"
                          style={{ backgroundColor: theme.swatch }}
                        />
                        <span className="font-title text-light-on-surface dark:text-dark-on-surface truncate">
                          {name}
                        </span>
                        <span className="font-num text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          ({entry.count})
                        </span>
                      </div>
                      <span className="font-num font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums shrink-0">
                        {formatMoney(entry.monthlyTotal, currency, lang)}{' '}
                        <span className="font-normal text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          · {entry.sharePct}%
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-card-low overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(5, entry.sharePct)}%`,
                          backgroundColor: theme.swatch,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        )}

        {/* 5. Top 3 Highest Subscriptions Highlight Card */}
        {insights.topSubscriptions.length > 0 && (
          <article className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-4 shadow-sm border border-light-outline-variant/60 dark:border-dark-border flex flex-col gap-3">
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              {t.topSubscriptions}
            </h2>
            <div className="flex flex-col divide-y divide-light-outline-variant/40 dark:divide-dark-border/60">
              {insights.topSubscriptions.map((entry, idx) => (
                <button
                  key={entry.item.id}
                  type="button"
                  onClick={() => onEditItem(entry.item)}
                  className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 gap-3 text-start hover:opacity-85 transition-opacity"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 font-num text-[12px] font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant text-center shrink-0">
                      #{idx + 1}
                    </span>
                    <BrandLogo
                      name={entry.item.name}
                      website={entry.item.website}
                      logoMode={entry.item.logoMode}
                      brandColor={entry.item.brandColor}
                      brandTextColor={entry.item.brandTextColor}
                      brandShort={entry.item.brandShort}
                      customBadge={entry.item.customBadge}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="font-title text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {entry.item.name}
                      </p>
                      <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {getCycleLabel(entry.item.cycle, lang)}
                      </p>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="font-headline font-num text-body-md font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {formatMoney(entry.monthlyEquivalent, currency, lang)}
                    </p>
                    {entry.item.cycle === 'yearly' && (
                      <p className="font-num text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatMoney(entry.displayAmount, currency, lang)} {t.perYearShort}
                      </p>
                    )}
                    {(entry.item.cycle === 'quarterly' ||
                      entry.item.cycle === 'semi_annual' ||
                      entry.item.cycle === 'prepaid') && (
                      <p className="font-num text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatMoney(entry.displayAmount, currency, lang)} ·{' '}
                        {getCycleLabel(entry.item.cycle, lang)}
                      </p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </article>
        )}

        {/* 6. Interactive 6-Month Spending Rhythm Bar Chart */}
        <article className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-5 shadow-rema-card dark:shadow-rema-card-dark border border-light-outline-variant/60 dark:border-dark-border flex flex-col gap-4">
          <header className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {t.monthlyRhythm}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.sixMonthSpend}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-sky text-on-sky dark:bg-dark-sky dark:text-dark-on-sky font-label text-[11px] font-semibold tabular-nums whitespace-nowrap">
              {t.avgLabel}{' '}
              <span className="font-num">
                {formatAmount(insights.sixMonthAverage, 0)} {sym}
              </span>
            </span>
          </header>

          <div className="grid grid-cols-6 gap-2 items-end h-44 pt-6">
            {insights.rhythm.map((point, idx) => {
              const isActive = idx === activeBarIdx;
              const pct = hasAnyRhythmSpend
                ? Math.max(14, Math.round((point.total / maxBarValue) * 100))
                : 8;
              const monthShort = getMonthName(point.month0, lang, true);

              return (
                <button
                  key={`${point.year}-${point.month0}`}
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setActiveBarIdx(idx);
                  }}
                  className="flex flex-col items-center gap-2 h-full justify-end focus:outline-none"
                >
                  <span
                    className={`font-num text-[11px] font-bold tabular-nums transition-opacity ${
                      isActive
                        ? 'text-chart-bar-active dark:text-[#8CB9FF] opacity-100'
                        : 'opacity-0 pointer-events-none'
                    }`}
                  >
                    {formatAmount(point.total, 0)}
                  </span>
                  <div className="w-full flex justify-center items-end flex-1 min-h-0">
                    <div
                      className={`w-7 sm:w-8 rounded-full transition-all duration-300 ${
                        isActive
                          ? 'bg-chart-bar-active dark:bg-[#7FB0FF] shadow-md scale-x-105'
                          : 'bg-chart-bar dark:bg-[#3A5A8C]'
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded-full font-label text-[11px] font-semibold whitespace-nowrap ${
                      isActive
                        ? 'bg-sky text-on-sky dark:bg-dark-sky dark:text-dark-on-sky'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {monthShort}
                  </span>
                </button>
              );
            })}
          </div>

          {activePoint && (
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-light-outline-variant/60 dark:border-dark-border">
              <div>
                <p className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  {getMonthName(activePoint.month0, lang)}{' '}
                  <span className="font-num tabular-nums">{activePoint.year}</span>
                </p>
                <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.includingInstallments}
                </p>
              </div>
              <span className="font-headline font-num text-headline-sm text-chart-bar-active dark:text-[#8CB9FF] tabular-nums">
                {formatMoney(activePoint.total, currency, lang)}
              </span>
            </div>
          )}
        </article>
      </main>
    </div>
  );
};

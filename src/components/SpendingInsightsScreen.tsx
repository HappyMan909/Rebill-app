import React, { useMemo, useState } from 'react';
import { getCategoryTheme } from '../data/palette';
import type { Category, Language, PaidRecords, PaymentMethod, SubscriptionItem } from '../types';
import {
  calculateHeroMetrics,
  calculateInsights,
  calculatePaymentMethodBreakdown,
  getItemDisplayAmount,
  getMonthOccurrences,
} from '../utils/calculations';
import { hapticLight, hapticSelection } from '../utils/haptics';
import {
  formatAmount,
  formatMoney,
  getCurrencySymbol,
  getCycleLabel,
  getDefaultCategoryName,
  getMonthName,
  getMonthNames,
  getPaymentMethodName,
  getTranslations,
  isRtlLanguage,
} from '../utils/i18n';
import { AnimatedMoney } from './AnimatedMoney';
import { AppIcon } from './AppIcon';
import { BrandLogo } from './BrandLogo';
import { GpuProgressBar } from './GpuProgressBar';

interface SpendingInsightsScreenProps {
  items: SubscriptionItem[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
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
  paymentMethods,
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
  const [monthNavDir, setMonthNavDir] = useState<'forward' | 'backward' | null>(null);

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

  // Due by Payment Method (Clean UI Rule: empty when no active subscription has a payment method)
  const paymentMethodBreakdown = useMemo(
    () =>
      calculatePaymentMethodBreakdown(
        items,
        paymentMethods,
        paidRecords,
        refYear,
        refMonth0,
        currency,
        usdToSarRate,
        customRates
      ),
    [items, paymentMethods, paidRecords, refYear, refMonth0, currency, usdToSarRate, customRates]
  );

  const totalRemainingByPaymentMethods = useMemo(
    () => paymentMethodBreakdown.reduce((sum, entry) => sum + entry.remainingAmount, 0),
    [paymentMethodBreakdown]
  );

  const hasAnyRhythmSpend = useMemo(
    () => insights.rhythm.some((r) => r.total > 0),
    [insights.rhythm]
  );

  const maxBarValue = useMemo(
    () => Math.max(...insights.rhythm.map((r) => r.total), 1),
    [insights.rhythm]
  );

  // Three-way segmented progress bar shares (Monthly / Multi-Month Yearly / Prepaid)
  const { monthlyBarPct, yearlyBarPct, prepaidBarPct } = useMemo(() => {
    if (insights.trueMonthlyCost <= 0) {
      return { monthlyBarPct: 0, yearlyBarPct: 0, prepaidBarPct: 0 };
    }
    const mPct = Math.round((insights.monthlyPlansSum / insights.trueMonthlyCost) * 100);
    const yPct = Math.round((insights.multiMonthAmortizedSum / insights.trueMonthlyCost) * 100);
    const pPct = Math.max(0, 100 - mPct - yPct);
    return { monthlyBarPct: mPct, yearlyBarPct: yPct, prepaidBarPct: pPct };
  }, [insights]);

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
    <div className="min-h-screen max-w-md mx-auto px-5 pt-safe-top pb-safe-nav flex flex-col gap-4">
      {/* Header with Export PDF + Month/Year Selector */}
      <header className="relative flex items-center justify-between gap-2">
        <h1 className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface">
          {t.insightsTitle}
        </h1>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenPdfExport}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface px-3.5 py-2 shadow-sm dark:shadow-none press-scale"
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
            className="inline-flex items-center justify-center gap-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-border px-3 py-2 shadow-rema-card dark:shadow-none press-scale"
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
          <div className="animate-popover-enter absolute top-12 end-0 z-30 w-64 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-3 shadow-rema-popover dark:shadow-none border border-light-outline-variant dark:border-dark-border">
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={() => {
                  hapticSelection();
                  setMonthNavDir('backward');
                  setRefYear((y) => y - 1);
                }}
                className="w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-card-low border border-transparent dark:border-dark-border inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface press-scale"
              >
                <AppIcon name={isRtl ? 'chevron_right' : 'chevron_left'} size={16} />
              </button>
              <span className="font-headline font-num text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {refYear}
              </span>
              <button
                type="button"
                onClick={() => {
                  hapticSelection();
                  setMonthNavDir('forward');
                  setRefYear((y) => y + 1);
                }}
                className="w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-card-low border border-transparent dark:border-dark-border inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface press-scale"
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
                    hapticSelection();
                    if (idx !== refMonth0) {
                      setMonthNavDir(idx > refMonth0 ? 'forward' : 'backward');
                    }
                    setRefMonth0(idx);
                    setActiveBarIdx(5);
                    setShowMonthMenu(false);
                  }}
                  className={`py-1.5 rounded-lg font-label text-[12px] press-scale truncate ${
                    idx === refMonth0
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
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
      <main
        key={`insights-${refYear}-${refMonth0}`}
        className={`flex flex-col gap-3.5 ${
          monthNavDir === 'forward'
            ? 'animate-slide-forward'
            : monthNavDir === 'backward'
            ? 'animate-slide-backward'
            : ''
        }`}
      >
        {insights.activeCount === 0 && (
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-4 border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark border border-transparent dark:border-dark-border inline-flex items-center justify-center shrink-0">
              <AppIcon name="insights" size={19} />
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.emptyInsightsHint}
            </p>
          </div>
        )}

        {/* 1. Hero Card: True Monthly Cost + Yearly Projection + Optional Budget */}
        <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-4 sm:p-5 shadow-rema-card dark:shadow-none flex flex-col gap-3.5">
          <header className="flex items-start justify-between gap-2">
            <div className="flex flex-col gap-1">
              <p className="font-label text-label-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.trueMonthlyCost}
              </p>
              <h2 className="font-display font-num text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
                <AnimatedMoney
                  value={insights.trueMonthlyCost}
                  currency={currency}
                  lang={lang}
                />
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {t.yearlyProjection}:{' '}
                <strong className="font-num font-semibold text-light-on-surface dark:text-dark-on-surface">
                  <AnimatedMoney
                    value={insights.yearlyProjection}
                    currency={currency}
                    lang={lang}
                  />
                </strong>
              </p>
            </div>
            <span
              className="w-10 h-10 rounded-full bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark border border-mint/15 dark:border-dark-border inline-flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <AppIcon name="account_balance_wallet" size={19} />
            </span>
          </header>

          {/* Segmented Progress Bar: Monthly (Mint) / Yearly (Blue) / Prepaid (Teal) */}
          <div className="flex flex-col gap-2.5">
            <div className="w-full h-2.5 rounded-full bg-light-surface-container-low dark:bg-dark-card-low overflow-hidden">
              <div className="w-full h-full flex gap-0.5 animate-bar-reveal-x">
                {monthlyBarPct > 0 && (
                  <div
                    className="h-full bg-mint dark:bg-mint-dark first:rounded-s-full last:rounded-e-full"
                    style={{ width: `${monthlyBarPct}%` }}
                  />
                )}
                {yearlyBarPct > 0 && (
                  <div
                    className="h-full bg-blue dark:bg-blue-dark first:rounded-s-full last:rounded-e-full"
                    style={{ width: `${yearlyBarPct}%` }}
                  />
                )}
                {prepaidBarPct > 0 && (
                  <div
                    className="h-full bg-teal dark:bg-teal-dark first:rounded-s-full last:rounded-e-full"
                    style={{ width: `${prepaidBarPct}%` }}
                  />
                )}
              </div>
            </div>
            <div className="flex items-center flex-wrap gap-x-4 gap-y-1.5 text-[11.5px] font-label font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-mint dark:bg-mint-dark shrink-0" />
                {t.monthlyPlans} · {formatMoney(insights.monthlyPlansSum, currency, lang)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-blue dark:bg-blue-dark shrink-0" />
                {t.yearlyAmortized} · {formatMoney(insights.multiMonthAmortizedSum, currency, lang)}
              </span>
              {insights.prepaidCount > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-teal dark:bg-teal-dark shrink-0" />
                  {t.prepaidAmortizedLabel} ·{' '}
                  {formatMoney(insights.prepaidAmortizedMonthly, currency, lang)}
                </span>
              )}
            </div>
          </div>

          {/* Optional Monthly Budget Usage Indicator */}
          {budgetPct !== null && monthlyBudget && (
            <div className="pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[12px] font-label font-semibold tabular-nums">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.budgetUsage} ({formatMoney(monthlyBudget, currency, lang)})
                </span>
                <span
                  className={
                    budgetPct > 100
                      ? 'text-coral-light dark:text-coral-dark'
                      : 'text-mint-light dark:text-mint-dark'
                  }
                >
                  {budgetPct > 100 ? `${t.overBudget} (${budgetPct}%)` : `${budgetPct}% ${t.ofBudget}`}
                </span>
              </div>
              <GpuProgressBar
                percent={Math.min(100, budgetPct)}
                isRtl={isRtl}
                animateOnMount
                delayMs={40}
                fillClassName={
                  budgetPct > 100
                    ? 'bg-coral dark:bg-coral-dark'
                    : 'bg-mint dark:bg-mint-dark'
                }
              />
            </div>
          )}
        </article>

        {/* 2. This Month Status: Paid vs Remaining Progress */}
        <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-4 shadow-rema-card dark:shadow-none flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {t.thisMonthStatus}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark font-num text-[11.5px] font-semibold tabular-nums">
              {monthStatus.paidCount}/{monthStatus.totalCount} · {monthStatus.paidPct}%
            </span>
          </div>

          <GpuProgressBar
            percent={monthStatus.paidPct > 0 ? Math.max(4, monthStatus.paidPct) : 0}
            isRtl={isRtl}
            animateOnMount
            delayMs={60}
            fillClassName="bg-mint dark:bg-mint-dark"
          />

          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <div className="rounded-md bg-light-surface-container-low dark:bg-dark-card-low border border-transparent dark:border-dark-outline-variant px-3.5 py-2.5 flex flex-col gap-0.5">
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.paidLabel}
              </p>
              <p className="font-headline font-num text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                <AnimatedMoney
                  value={monthStatus.paidAmount}
                  currency={currency}
                  lang={lang}
                />
              </p>
            </div>
            <div className="rounded-md bg-light-surface-container-low dark:bg-dark-card-low border border-transparent dark:border-dark-outline-variant px-3.5 py-2.5 flex flex-col gap-0.5">
              <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.remainingLabel}
              </p>
              <p className="font-headline font-num text-headline-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                <AnimatedMoney
                  value={monthStatus.remainingAmount}
                  currency={currency}
                  lang={lang}
                />
              </p>
            </div>
          </div>
        </article>

        {/* 3. Two-Column Bento: Payments & Installments + Yearly Plans (Unified Surface Harmony) */}
        <div className="grid grid-cols-2 gap-3">
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-4 shadow-rema-card dark:shadow-none flex flex-col justify-between gap-3.5 min-h-[144px]">
            <header className="flex items-start justify-between gap-1.5">
              <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface leading-snug">
                {t.paymentsProgress}
              </p>
              <span className="w-8 h-8 rounded-full bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark inline-flex items-center justify-center shrink-0">
                <AppIcon name="credit_score" size={17} />
              </span>
            </header>
            {insights.debtCount === 0 ? (
              <div className="flex flex-col gap-2">
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.noPaymentsYet}
                </p>
                <div className="w-full h-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-card-low overflow-hidden" />
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline font-num text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {formatAmount(insights.debtRemainingAmount, 0)}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {sym} {t.leftLabel} · {t.paidPctLabel(insights.debtPaidPct)}
                </p>
                <div className="mt-1">
                  <GpuProgressBar
                    percent={insights.debtPaidPct}
                    isRtl={isRtl}
                    animateOnMount
                    delayMs={80}
                    fillClassName="bg-coral dark:bg-coral-dark"
                  />
                </div>
              </div>
            )}
          </article>

          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-4 shadow-rema-card dark:shadow-none flex flex-col justify-between gap-3.5 min-h-[144px]">
            <header className="flex items-start justify-between gap-1.5">
              <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface leading-snug">
                {t.yearlyTotal}
              </p>
              <span className="w-8 h-8 rounded-full bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark inline-flex items-center justify-center shrink-0">
                <AppIcon name="event_repeat" size={17} />
              </span>
            </header>
            <div className="flex flex-col gap-1.5">
              <h2 className="font-headline font-num text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatAmount(insights.yearlyTotal, 2)}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {sym} · {t.annualPlansCount(insights.yearlyCount)}
              </p>
              <div className="mt-1">
                <GpuProgressBar
                  percent={insights.yearlyCount > 0 ? Math.max(12, yearlyBarPct) : 0}
                  isRtl={isRtl}
                  animateOnMount
                  delayMs={100}
                  fillClassName="bg-blue dark:bg-blue-dark"
                />
              </div>
            </div>
          </article>
        </div>

        {/* 3b. Active Prepaid Passes Summary (Unified Surface + Amber Tinted Badge) */}
        {insights.prepaidCount > 0 && (
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-4 shadow-rema-card dark:shadow-none flex items-center justify-between gap-3">
            <div className="min-w-0 flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark inline-flex items-center justify-center shrink-0">
                  <AppIcon name="hourglass_top" size={15} />
                </span>
                <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  {t.prepaidSummaryTitle}
                </p>
              </div>
              <h2 className="font-headline font-num text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {formatMoney(insights.prepaidTotalPaid, currency, lang)}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {t.prepaidPassesCount(insights.prepaidCount)} ·{' '}
                {formatMoney(insights.prepaidAmortizedMonthly, currency, lang)} {t.perMonthShort}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark font-label text-label-sm shrink-0">
              {t.paid}
            </span>
          </article>
        )}

        {/* 3c. Due by Payment Method Bento Card — Clean UI Rule: only rendered if >= 1 active item has a card/wallet */}
        {paymentMethodBreakdown.length > 0 && (
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-4 shadow-rema-card dark:shadow-none flex flex-col gap-3.5">
            <header className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {t.dueByPaymentMethodTitle}
                </h2>
                <p className="font-body text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                  {t.dueByPaymentMethodSubtitle}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full font-num text-[11.5px] font-semibold tabular-nums shrink-0 ${
                  totalRemainingByPaymentMethods > 0
                    ? 'bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark'
                    : 'bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark'
                }`}
              >
                {totalRemainingByPaymentMethods > 0
                  ? formatMoney(totalRemainingByPaymentMethods, currency, lang)
                  : t.allSettledShort}
              </span>
            </header>

            <div className="flex flex-col gap-3">
              {paymentMethodBreakdown.map((entry) => {
                const token = getCategoryTheme(entry.method.color);
                const pmName = getPaymentMethodName(entry.method, lang);
                const paidPct =
                  entry.totalMonthAmount > 0
                    ? Math.min(100, Math.round((entry.paidAmount / entry.totalMonthAmount) * 100))
                    : 0;
                const remainingShare =
                  totalRemainingByPaymentMethods > 0
                    ? Math.max(
                        6,
                        Math.round((entry.remainingAmount / totalRemainingByPaymentMethods) * 100)
                      )
                    : entry.totalMonthAmount > 0
                    ? 100
                    : 0;

                return (
                  <div
                    key={entry.method.id}
                    className="rounded-xl bg-light-surface-container-low/75 dark:bg-dark-card-low border border-transparent dark:border-dark-outline-variant p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 border ${token.badgeBg} ${token.badgeText} ${token.badgeBorder}`}
                        >
                          <AppIcon name={entry.method.icon} size={17} />
                        </span>
                        <div className="min-w-0">
                          <p className="font-title text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {pmName}
                          </p>
                          <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {entry.dueCount > 0
                              ? `${t.itemsCount(entry.dueCount)}${
                                  entry.paidAmount > 0
                                    ? ` · ${paidPct}% ${t.paid}`
                                    : ''
                                }`
                              : t.noDueThisMonthShort}
                          </p>
                        </div>
                      </div>

                      <div className="text-end shrink-0">
                        {entry.dueCount === 0 ? (
                          <span className="font-num text-body-sm font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {formatMoney(0, currency, lang)}
                          </span>
                        ) : entry.remainingAmount === 0 ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full accent-pill font-label text-[11px] font-semibold">
                            <AppIcon name="check_circle" size={12} />
                            <span>{t.allSettledShort}</span>
                          </span>
                        ) : (
                          <>
                            <p className="font-headline font-num text-[15px] font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                              {formatMoney(entry.remainingAmount, currency, lang)}
                            </p>
                            <p className="font-label text-[10.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {entry.paidAmount > 0
                                ? `${t.toLoadLabel} / ${formatMoney(entry.totalMonthAmount, currency, lang)}`
                                : t.toLoadLabel}
                            </p>
                          </>
                        )}
                      </div>
                    </div>

                    {entry.totalMonthAmount > 0 && (
                      <GpuProgressBar
                        percent={entry.remainingAmount === 0 ? 100 : remainingShare}
                        isRtl={isRtl}
                        animateOnMount
                        delayMs={80}
                        trackClassName="w-full h-1.5 rounded-full bg-light-surface-container dark:bg-dark-card"
                        fillClassName={
                          entry.remainingAmount === 0
                            ? 'bg-mint dark:bg-mint-dark'
                            : token.swatchBg
                        }
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </article>
        )}

        {/* 4. Category Breakdown with Harmonized Semantic Bars */}
        {insights.categoryBreakdown.length > 0 && (
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-4 shadow-rema-card dark:shadow-none flex flex-col gap-3.5">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {t.categoryBreakdown}
            </h2>
            <div className="flex flex-col gap-3">
              {insights.categoryBreakdown.map((entry, idx) => {
                const theme = getCategoryTheme(entry.category.color);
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
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${theme.swatchBg}`}
                        />
                        <span className="font-body font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                          {name}
                        </span>
                        <span className="font-num text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          ({entry.count})
                        </span>
                      </div>
                      <span className="font-num font-semibold text-light-on-surface dark:text-dark-on-surface tabular-nums shrink-0">
                        {formatMoney(entry.monthlyTotal, currency, lang)}{' '}
                        <span className="font-normal text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          · {entry.sharePct}%
                        </span>
                      </span>
                    </div>
                    <GpuProgressBar
                      percent={Math.max(4, entry.sharePct)}
                      isRtl={isRtl}
                      animateOnMount
                      delayMs={Math.min(idx * 24, 120)}
                      fillClassName={theme.swatchBg}
                    />
                  </div>
                );
              })}
            </div>
          </article>
        )}

        {/* 5. Top 3 Highest Subscriptions Highlight Card */}
        {insights.topSubscriptions.length > 0 && (
          <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-4 shadow-rema-card dark:shadow-none flex flex-col gap-3">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              {t.topSubscriptions}
            </h2>
            <div className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant">
              {insights.topSubscriptions.map((entry, idx) => {
                const amtInfo = getItemDisplayAmount(
                  entry.item,
                  currency,
                  usdToSarRate,
                  customRates
                );
                return (
                <button
                  key={entry.item.id}
                  type="button"
                  onClick={() => onEditItem(entry.item)}
                  className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0 gap-3 text-start press-card rounded-lg"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 font-mono text-[12px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant text-center shrink-0 tabular-nums">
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
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {getCycleLabel(entry.item.cycle, lang)}
                      </p>
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="font-title font-num text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {formatMoney(entry.monthlyEquivalent, currency, lang)}
                    </p>
                    {entry.item.cycle === 'yearly' && (
                      <p className="font-num text-[10.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatMoney(entry.displayAmount, currency, lang)} {t.perYearShort}
                      </p>
                    )}
                    {(entry.item.cycle === 'quarterly' ||
                      entry.item.cycle === 'semi_annual' ||
                      entry.item.cycle === 'prepaid') && (
                      <p className="font-num text-[10.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatMoney(entry.displayAmount, currency, lang)} ·{' '}
                        {getCycleLabel(entry.item.cycle, lang)}
                      </p>
                    )}
                    {amtInfo.isConverted && (
                      <p className="font-num text-[10.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatMoney(amtInfo.originalAmount, amtInfo.originalCurrency, lang)}
                      </p>
                    )}
                  </div>
                </button>
                );
              })}
            </div>
          </article>
        )}

        {/* 6. Interactive 6-Month Spending Rhythm Bar Chart */}
        <article className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-4 sm:p-5 shadow-rema-card dark:shadow-none flex flex-col gap-4">
          <header className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {t.monthlyRhythm}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.sixMonthSpend}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark font-label text-[11.5px] font-semibold tabular-nums whitespace-nowrap">
              {t.avgLabel}{' '}
              <span className="font-num">
                {formatAmount(insights.sixMonthAverage, 0)} {sym}
              </span>
            </span>
          </header>

          <div
            key={`rhythm-${refYear}-${refMonth0}`}
            className="grid grid-cols-6 gap-2 items-end h-40 pt-5"
          >
            {insights.rhythm.map((point, idx) => {
              const isActive = idx === activeBarIdx;
              const pct = hasAnyRhythmSpend
                ? Math.max(12, Math.round((point.total / maxBarValue) * 100))
                : 8;
              const monthShort = getMonthName(point.month0, lang, true);

              return (
                <button
                  key={`${point.year}-${point.month0}`}
                  type="button"
                  onClick={() => {
                    hapticSelection();
                    setActiveBarIdx(idx);
                  }}
                  className="flex flex-col items-center gap-1.5 h-full justify-end focus:outline-none press-scale"
                >
                  <span
                    className={`font-num text-[11px] font-semibold tabular-nums transition-opacity duration-state-change ease-state-change ${
                      isActive
                        ? 'text-blue-light dark:text-blue-dark opacity-100'
                        : 'opacity-0 pointer-events-none'
                    }`}
                  >
                    {formatAmount(point.total, 0)}
                  </span>
                  <div className="w-full flex justify-center items-end flex-1 min-h-0">
                    <div
                      className={`w-6 sm:w-7 rounded-full gpu-bar-col animate-bar-rise-y transition-colors duration-state-change ease-state-change ${
                        isActive
                          ? 'bg-blue dark:bg-blue-dark'
                          : 'bg-blue-tint-light border border-light-outline-variant dark:bg-blue-tint-dark dark:border-dark-border'
                      }`}
                      style={{
                        height: `${pct}%`,
                        animationDelay: `${idx * 24}ms`,
                      }}
                    />
                  </div>
                  <span
                    className={`px-1 py-0.5 font-label text-[11px] whitespace-nowrap transition-colors duration-state-change ${
                      isActive
                        ? 'font-semibold text-light-on-surface dark:text-dark-on-surface'
                        : 'font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {monthShort}
                  </span>
                </button>
              );
            })}
          </div>

          {activePoint && (
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-light-outline-variant dark:border-dark-outline-variant">
              <div>
                <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  {getMonthName(activePoint.month0, lang)}{' '}
                  <span className="font-num tabular-nums">{activePoint.year}</span>
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.includingInstallments}
                </p>
              </div>
              <span className="font-headline font-num text-headline-sm text-blue-light dark:text-blue-dark tabular-nums">
                <AnimatedMoney
                  value={activePoint.total}
                  currency={currency}
                  lang={lang}
                />
              </span>
            </div>
          )}
        </article>
      </main>
    </div>
  );
};

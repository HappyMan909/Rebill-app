import React, { useMemo, useState } from 'react';
import type {
  CycleFilter,
  Language,
  PaidRecords,
  SubscriptionItem,
  ThemeMode,
} from '../types';
import {
  buildCalendarGrid,
  calculateHeroMetrics,
  getItemDisplayAmount,
  getMonthOccurrences,
  getUpcomingEntries,
  isItemActive,
  type MonthOccurrence,
} from '../utils/calculations';
import { hapticLight } from '../utils/haptics';
import {
  formatDayMonth,
  formatMoney,
  getCycleLabel,
  getMonthName,
  getMonthNames,
  getTranslations,
  getWeekdayLabels,
  isRtlLanguage,
} from '../utils/i18n';
import { AppIcon } from './AppIcon';
import { BrandLogo } from './BrandLogo';
import { PausedSection } from './PausedSection';

interface HomeCalendarScreenProps {
  items: SubscriptionItem[];
  paidRecords: PaidRecords;
  lang: Language;
  currency: string;
  usdToSarRate: number;
  customRates?: Record<string, number>;
  weekStartsOnSunday: boolean;
  theme: ThemeMode;
  onQuickToggleTheme: () => void;
  onEditItem: (item: SubscriptionItem) => void;
  onTogglePaid: (itemId: string, year: number, month0: number) => void;
  onTogglePause: (itemId: string) => void;
  onAddClick?: () => void;
  selectedDay: number | null;
  onSelectDay: (day: number | null) => void;
}

const SPIRAL_RINGS = Array.from({ length: 10 }, (_, i) => i);

export const HomeCalendarScreen: React.FC<HomeCalendarScreenProps> = ({
  items,
  paidRecords,
  lang,
  currency,
  usdToSarRate,
  customRates,
  weekStartsOnSunday,
  theme,
  onQuickToggleTheme,
  onEditItem,
  onTogglePaid,
  onTogglePause,
  onAddClick,
  selectedDay,
  onSelectDay,
}) => {
  const t = getTranslations(lang);
  const isRtl = isRtlLanguage(lang);
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth0, setViewMonth0] = useState(now.getMonth());
  const [cycleFilter, setCycleFilter] = useState<CycleFilter>('all');
  const setSelectedDay = onSelectDay;
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [hidePaid, setHidePaid] = useState(false);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  const occurrences = useMemo(
    () =>
      getMonthOccurrences(
        items,
        paidRecords,
        viewYear,
        viewMonth0,
        cycleFilter,
        currency,
        usdToSarRate,
        customRates
      ),
    [items, paidRecords, viewYear, viewMonth0, cycleFilter, currency, usdToSarRate, customRates]
  );

  const occurrencesByDay = useMemo(() => {
    const map = new Map<number, MonthOccurrence[]>();
    for (const occ of occurrences) {
      const list = map.get(occ.day) || [];
      list.push(occ);
      map.set(occ.day, list);
    }
    return map;
  }, [occurrences]);

  const hero = useMemo(
    () => calculateHeroMetrics(occurrences, currency, usdToSarRate, customRates),
    [occurrences, currency, usdToSarRate, customRates]
  );

  const calendarCells = useMemo(
    () => buildCalendarGrid(viewYear, viewMonth0, weekStartsOnSunday),
    [viewYear, viewMonth0, weekStartsOnSunday]
  );

  const upcomingEntries = useMemo(
    () =>
      getUpcomingEntries(
        items,
        paidRecords,
        cycleFilter,
        viewYear,
        viewMonth0,
        sortBy,
        hidePaid,
        currency,
        usdToSarRate,
        customRates
      ),
    [
      items,
      paidRecords,
      cycleFilter,
      viewYear,
      viewMonth0,
      sortBy,
      hidePaid,
      currency,
      usdToSarRate,
      customRates,
    ]
  );

  const pausedItems = useMemo(() => items.filter((it) => !isItemActive(it)), [items]);

  const weekdays = useMemo(
    () => getWeekdayLabels(lang, weekStartsOnSunday),
    [lang, weekStartsOnSunday]
  );
  const shortMonths = useMemo(() => getMonthNames(lang, true), [lang]);

  const selectedDayItems = selectedDay !== null ? occurrencesByDay.get(selectedDay) || [] : [];
  const selectedDayTotal = selectedDayItems.reduce(
    (sum, o) =>
      sum + getItemDisplayAmount(o.item, currency, usdToSarRate, customRates).convertedAmount,
    0
  );

  const goPrevMonth = () => {
    hapticLight();
    setSelectedDay(null);
    if (viewMonth0 === 0) {
      setViewYear((y) => y - 1);
      setViewMonth0(11);
    } else {
      setViewMonth0((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    hapticLight();
    setSelectedDay(null);
    if (viewMonth0 === 11) {
      setViewYear((y) => y + 1);
      setViewMonth0(0);
    } else {
      setViewMonth0((m) => m + 1);
    }
  };

  const goToday = () => {
    hapticLight();
    setSelectedDay(null);
    setViewYear(now.getFullYear());
    setViewMonth0(now.getMonth());
    setShowMonthPicker(false);
  };

  const heroSubtitle =
    hero.totalCount > 0 && hero.remainingAmount === 0
      ? t.allPaidThisMonth
      : cycleFilter === 'monthly'
      ? t.remainingMonthly
      : cycleFilter === 'yearly'
      ? t.remainingYearly
      : t.remainingThisMonth;

  const isViewingTodayMonth =
    viewYear === now.getFullYear() && viewMonth0 === now.getMonth();

  const themeIcon =
    theme === 'dark' ? 'light_mode' : theme === 'light' ? 'dark_mode' : 'contrast';

  return (
    <div className="min-h-screen max-w-md mx-auto px-5 pt-safe-top pb-safe-nav flex flex-col gap-5">
      {/* Perfectly Centered 3-Column Header */}
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex items-center justify-start gap-1.5">
          <button
            type="button"
            onClick={onQuickToggleTheme}
            aria-label={t.themeLabel}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-border transition-colors duration-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-card-low active:scale-95 shrink-0"
          >
            <AppIcon name={themeIcon} size={18} />
          </button>
          {!isViewingTodayMonth && (
            <button
              type="button"
              onClick={goToday}
              className="px-2.5 py-1 rounded-full accent-pill font-label text-[11px] font-semibold whitespace-nowrap transition-transform active:scale-95"
            >
              {t.today}
            </button>
          )}
        </div>

        <h1 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface text-center truncate">
          {t.appTitle}
        </h1>

        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setShowFiltersPanel((v) => !v);
            }}
            aria-label="Filter options"
            aria-expanded={showFiltersPanel}
            className={`inline-flex items-center justify-center w-10 h-10 rounded-full border transition-colors duration-state-change shrink-0 ${
              showFiltersPanel || hidePaid
                ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-[#F7F7F5] dark:text-[#141413] dark:border-[#F7F7F5]'
                : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border hover:bg-light-surface-container-low dark:hover:bg-dark-card-low'
            }`}
          >
            <AppIcon name="tune" size={18} />
          </button>
        </div>
      </header>

      {/* Expandable Filter Options Strip */}
      {showFiltersPanel && (
        <div className="animate-popover-enter -mt-2 flex flex-wrap items-center justify-center gap-2 p-2.5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant/70 dark:border-dark-border shadow-sm">
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setHidePaid((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-sm transition-colors ${
              hidePaid
                ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413]'
                : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface'
            }`}
          >
            <AppIcon name={hidePaid ? 'visibility_off' : 'check_circle'} size={15} />
            {hidePaid ? t.showPaid : t.hidePaid}
          </button>
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setSortBy((s) => (s === 'date' ? 'amount' : 'date'));
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface font-label text-label-sm"
          >
            <AppIcon name="swap_vert" size={15} />
            {sortBy === 'date' ? t.byDate : t.byAmount}
          </button>
        </div>
      )}

      {/* Hero Metric + Segmented Pill Toggle */}
      <section className="flex flex-col items-center text-center gap-2">
        <div>
          <p className="font-display font-num text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
            {formatMoney(hero.remainingAmount, currency, lang)}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            {heroSubtitle}
          </p>
          {hero.paidCount > 0 && (
            <div className="inline-flex items-center gap-1.5 mt-2 px-3 py-0.5 rounded-full accent-pill font-label text-[11px] font-semibold tabular-nums">
              <AppIcon name="check_circle" size={14} />
              <span>
                {hero.paidCount}/{hero.totalCount} {t.paidOfTotal}{' '}
                <span className="font-num">
                  {formatMoney(hero.totalMonthAmount, currency, lang)}
                </span>
              </span>
            </div>
          )}
        </div>

        {/* Billing Cycle Filter Segmented Pill */}
        <div className="mt-1">
          <div
            role="tablist"
            aria-label={t.billingCycle}
            className="inline-flex items-center p-1 rounded-full bg-light-surface-container dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border"
          >
            {(
              [
                { id: 'all', label: t.filterAll },
                { id: 'monthly', label: t.filterMonthly },
                { id: 'yearly', label: t.filterYearly },
              ] as const
            ).map((tab) => {
              const active = cycleFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  onClick={() => {
                    hapticLight();
                    setCycleFilter(tab.id);
                    setSelectedDay(null);
                  }}
                  className={`px-4 py-1.5 rounded-full transition-all duration-state-change ${
                    active
                      ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span className="font-label text-label-md">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tactile Spiral-Bound Calendar Card */}
      <section className="relative pt-3">
        {/* Realistic Spiral Rings */}
        <div
          className="absolute top-0 left-5 right-5 z-20 flex items-center justify-between pointer-events-none"
          aria-hidden="true"
        >
          {SPIRAL_RINGS.map((idx) => (
            <div key={idx} className="flex flex-col items-center">
              <div className="w-2.5 h-5 rounded-full bg-gradient-to-b from-light-surface-container-lowest via-light-outline to-light-on-surface-variant dark:from-[#54544F] dark:via-[#2C2C29] dark:to-[#171715] shadow-sm border border-light-outline-variant dark:border-[#3E3E3A]" />
              <div className="w-3 h-1.5 -mt-1 rounded-full bg-light-surface-container-high dark:bg-[#0B0B0A]" />
            </div>
          ))}
        </div>

        {/* Calendar Card */}
        <article className="relative rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card pt-7 pb-5 px-3.5 shadow-rema-card dark:shadow-rema-card-dark border border-light-outline-variant/60 dark:border-dark-border transition-colors duration-200">
          {/* Month / Year Header */}
          <header className="flex items-center justify-between mb-4 px-1">
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setShowMonthPicker((v) => !v);
              }}
              className="flex items-baseline gap-2 rounded-lg px-2 py-1 -mx-2 hover:bg-light-surface-container-low dark:hover:bg-dark-card-low transition-colors"
            >
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {getMonthName(viewMonth0, lang)}
              </h2>
              <span className="font-num text-title-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {viewYear}
              </span>
              <AppIcon
                name="expand_more"
                size={16}
                className={`text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform ${
                  showMonthPicker ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goPrevMonth}
                aria-label="Previous month"
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-card-low transition-colors active:scale-95"
              >
                <AppIcon name={isRtl ? 'chevron_right' : 'chevron_left'} size={18} />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                aria-label="Next month"
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-card-low transition-colors active:scale-95"
              >
                <AppIcon name={isRtl ? 'chevron_left' : 'chevron_right'} size={18} />
              </button>
            </div>
          </header>

          {/* Inline Month & Year Quick-Jumper */}
          {showMonthPicker && (
            <div className="animate-popover-enter mb-4 p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/70 dark:border-dark-border flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setViewYear((y) => y - 1)}
                  className="w-8 h-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center"
                >
                  <AppIcon name={isRtl ? 'chevron_right' : 'chevron_left'} size={16} />
                </button>
                <span className="font-headline font-num text-title-md tabular-nums">
                  {viewYear}
                </span>
                <button
                  type="button"
                  onClick={() => setViewYear((y) => y + 1)}
                  className="w-8 h-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center"
                >
                  <AppIcon name={isRtl ? 'chevron_left' : 'chevron_right'} size={16} />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {shortMonths.map((mName, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      hapticLight();
                      setViewMonth0(idx);
                      setSelectedDay(null);
                      setShowMonthPicker(false);
                    }}
                    className={`py-1.5 px-1 rounded-lg font-label text-[12px] transition-colors truncate ${
                      idx === viewMonth0
                        ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413]'
                        : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-card-high'
                    }`}
                  >
                    {mName}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 text-center mb-2">
            {weekdays.map((dayLabel, i) => (
              <span
                key={`${dayLabel}-${i}`}
                className="font-label text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant truncate px-0.5"
              >
                {dayLabel}
              </span>
            ))}
          </div>

          {/* Elevated Floating Active Day Popover */}
          {selectedDay !== null && selectedDayItems.length > 0 && (
            <div
              className="animate-popover-enter relative z-30 mb-3 rounded-xl bg-light-surface-container-lowest dark:bg-[#232320] p-4 shadow-rema-popover dark:shadow-rema-popover-dark border border-light-outline-variant dark:border-[#363632]"
              role="region"
              aria-label={t.renewalsOnDay}
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-light-outline-variant/70 dark:border-dark-border">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {formatDayMonth(viewYear, viewMonth0, selectedDay, lang)}
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-title font-num text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {formatMoney(selectedDayTotal, currency, lang)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedDay(null)}
                    aria-label={t.close}
                    className="w-6 h-6 rounded-full bg-light-surface-container-low dark:bg-dark-card-high text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center"
                  >
                    <AppIcon name="close" size={14} />
                  </button>
                </div>
              </div>

              <ul className="flex flex-col gap-2.5">
                {selectedDayItems.map(({ item, isPaid }) => {
                  const amountInfo = getItemDisplayAmount(
                    item,
                    currency,
                    usdToSarRate,
                    customRates
                  );
                  return (
                    <li
                      key={item.id}
                      className="flex flex-col gap-1 rounded-lg p-1.5 -mx-1.5 hover:bg-light-surface-container-low/70 dark:hover:bg-dark-card-high/60 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-start"
                        >
                          <BrandLogo
                            name={item.name}
                            website={item.website}
                            logoMode={item.logoMode}
                            brandColor={item.brandColor}
                            brandTextColor={item.brandTextColor}
                            brandShort={item.brandShort}
                            customBadge={item.customBadge}
                            size="xs"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p
                                className={`font-body text-body-md truncate ${
                                  isPaid
                                    ? 'line-through text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                    : 'text-light-on-surface dark:text-dark-on-surface'
                                }`}
                              >
                                {item.name}
                              </p>
                              {item.notes && (
                                <AppIcon
                                  name="sticky_note_2"
                                  size={13}
                                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                                />
                              )}
                            </div>
                            {item.paymentMethod && (
                              <span className="inline-block mt-0.5 px-1.5 py-0 rounded-full bg-light-surface-container-low dark:bg-dark-card-high font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {item.paymentMethod}
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-end">
                            <span className="block font-num text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {formatMoney(amountInfo.convertedAmount, currency, lang)}
                            </span>
                            {amountInfo.isConverted && (
                              <span className="block font-num text-[10px] text-light-outline dark:text-dark-on-surface-variant/75 tabular-nums">
                                {formatMoney(
                                  amountInfo.originalAmount,
                                  amountInfo.originalCurrency,
                                  lang
                                )}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              hapticLight();
                              onTogglePaid(item.id, viewYear, viewMonth0);
                            }}
                            title={isPaid ? t.paid : t.markPaid}
                            aria-label={isPaid ? t.paid : t.markPaid}
                            className={`w-6 h-6 rounded-full inline-flex items-center justify-center transition-colors ${
                              isPaid
                                ? 'accent-pill'
                                : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-border'
                            }`}
                          >
                            <AppIcon name="check" size={14} strokeWidth={2.5} />
                          </button>
                        </div>
                      </div>

                      {item.notes && (
                        <p className="ps-9 font-body text-[11px] leading-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {item.notes}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Full Dynamic Monthly Calendar Grid */}
          <div className="grid grid-cols-7 gap-y-2 text-center items-center">
            {calendarCells.map((cell) => {
              const dayOccs = cell.isCurrentMonth
                ? occurrencesByDay.get(cell.day) || []
                : [];
              const hasRenewals = dayOccs.length > 0;
              const isSelected = cell.isCurrentMonth && selectedDay === cell.day;
              const allPaid = hasRenewals && dayOccs.every((o) => o.isPaid);
              const primary = dayOccs[0]?.item;
              const extraCount = dayOccs.length - 1;

              if (!cell.isCurrentMonth) {
                return (
                  <div key={cell.key} className="h-12 flex items-center justify-center">
                    <span className="font-num text-body-md text-light-outline/45 dark:text-dark-on-surface-variant/35 tabular-nums">
                      {cell.day}
                    </span>
                  </div>
                );
              }

              if (isSelected) {
                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSelectedDay(null)}
                    className="h-12 flex items-center justify-center transition-transform active:scale-95"
                    aria-label={`${cell.day}, selected`}
                  >
                    <span className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] inline-flex items-center justify-center font-num font-bold text-body-md tabular-nums shadow-md">
                      {cell.day}
                    </span>
                  </button>
                );
              }

              if (hasRenewals && primary) {
                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => {
                      hapticLight();
                      setSelectedDay(cell.day);
                    }}
                    className="relative h-12 flex items-center justify-center transition-transform active:scale-95"
                    aria-label={`${cell.day}: ${dayOccs.map((d) => d.item.name).join(', ')}`}
                  >
                    <div
                      className={`relative inline-flex ${allPaid ? 'opacity-60' : ''} ${
                        cell.isToday
                          ? 'ring-2 ring-light-primary dark:ring-[#F7F7F5] ring-offset-1 dark:ring-offset-dark-card rounded-sm'
                          : ''
                      }`}
                    >
                      <BrandLogo
                        name={primary.name}
                        website={primary.website}
                        logoMode={primary.logoMode}
                        brandColor={primary.brandColor}
                        brandTextColor={primary.brandTextColor}
                        brandShort={primary.brandShort}
                        customBadge={primary.customBadge}
                        size="sm"
                      />

                      {extraCount > 0 && (
                        <span className="absolute -top-1 -start-1 min-w-[16px] h-[16px] px-1 rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] font-num text-[9px] font-bold inline-flex items-center justify-center shadow-sm border border-light-surface-container-lowest dark:border-dark-card">
                          +{extraCount}
                        </span>
                      )}

                      {allPaid && extraCount === 0 && (
                        <span className="absolute -top-1 -start-1 w-3.5 h-3.5 rounded-full accent-pill inline-flex items-center justify-center border border-light-surface-container-lowest dark:border-dark-card">
                          <AppIcon name="check" size={9} strokeWidth={3} />
                        </span>
                      )}

                      <span className="absolute -bottom-1 -end-1 px-1 min-w-[17px] h-[15px] rounded-full bg-light-surface-container-lowest dark:bg-dark-card-high border border-light-outline-variant dark:border-dark-border font-num text-[9px] font-bold text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center tabular-nums">
                        {cell.day}
                      </span>
                    </div>
                  </button>
                );
              }

              return (
                <div key={cell.key} className="h-12 flex items-center justify-center">
                  <span
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center font-num text-body-md tabular-nums ${
                      cell.isToday
                        ? 'accent-pill font-bold'
                        : 'text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {cell.day}
                  </span>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {/* Upcoming Section */}
      <section className="flex flex-col gap-3">
        <header className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {t.upcoming}
          </h2>
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setSortBy((s) => (s === 'date' ? 'amount' : 'date'));
            }}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            <span>{sortBy === 'date' ? t.byDate : t.byAmount}</span>
            <AppIcon name="swap_vert" size={14} />
          </button>
        </header>

        {upcomingEntries.length === 0 ? (
          items.length === 0 ? (
            <div className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-6 text-center border border-light-outline-variant/60 dark:border-dark-border shadow-sm flex flex-col items-center gap-2.5">
              <span className="w-12 h-12 rounded-2xl accent-pill inline-flex items-center justify-center mb-1">
                <AppIcon name="receipt_long" size={22} />
              </span>
              <p className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                {t.emptySubscriptionsTitle}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-[240px]">
                {t.emptySubscriptionsDesc}
              </p>
              {onAddClick && (
                <button
                  type="button"
                  onClick={onAddClick}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] font-label text-label-md shadow-sm active:scale-95 transition-transform"
                >
                  <AppIcon name="add" size={17} strokeWidth={2.4} />
                  <span>{t.addFirstSubscription}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-6 text-center border border-light-outline-variant/60 dark:border-dark-border shadow-sm flex flex-col items-center gap-2">
              <AppIcon
                name="event_available"
                size={26}
                className="text-light-outline dark:text-dark-on-surface-variant"
              />
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.noUpcoming}
              </p>
            </div>
          )
        ) : (
          <div className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-2 shadow-sm border border-light-outline-variant/60 dark:border-dark-border flex flex-col divide-y divide-light-outline-variant/40 dark:divide-dark-border/60">
            {upcomingEntries.map(({ item, nextYear, nextMonth0, nextDay, isPaid }) => {
              const amountInfo = getItemDisplayAmount(
                item,
                currency,
                usdToSarRate,
                customRates
              );
              const isExpanded = expandedRowId === item.id;

              return (
                <div key={item.id} className="flex flex-col">
                  <div className="flex items-center justify-between p-2.5 sm:p-3 gap-2.5 hover:bg-light-surface-container-low/50 dark:hover:bg-dark-card-low/60 rounded-xl transition-colors">
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-start"
                    >
                      <BrandLogo
                        name={item.name}
                        website={item.website}
                        logoMode={item.logoMode}
                        brandColor={item.brandColor}
                        brandTextColor={item.brandTextColor}
                        brandShort={item.brandShort}
                        customBadge={item.customBadge}
                        size="md"
                        className={isPaid ? 'opacity-60' : ''}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p
                            className={`font-title text-title-md truncate ${
                              isPaid
                                ? 'line-through text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                : 'text-light-on-surface dark:text-dark-on-surface'
                            }`}
                          >
                            {item.name}
                          </p>
                          <span
                            className={`px-2 py-0.5 rounded-full font-label text-[10px] font-semibold ${
                              item.cycle === 'yearly'
                                ? 'bg-sky text-on-sky dark:bg-dark-sky dark:text-dark-on-sky'
                                : item.cycle === 'debt'
                                ? 'bg-peach text-on-peach dark:bg-dark-peach dark:text-dark-on-peach'
                                : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          >
                            {getCycleLabel(item.cycle, lang)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {formatDayMonth(nextYear, nextMonth0, nextDay, lang, true)}
                          </p>
                          {item.paymentMethod && (
                            <span className="px-1.5 py-0 rounded-full bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/50 dark:border-dark-border font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {item.paymentMethod}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <div className="flex items-center gap-1.5">
                        {item.notes && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRowId((cur) => (cur === item.id ? null : item.id))
                            }
                            aria-label={t.notesLabel}
                            aria-expanded={isExpanded}
                            className={`w-6 h-6 rounded-full inline-flex items-center justify-center transition-colors ${
                              isExpanded
                                ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413]'
                                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          >
                            <AppIcon name="sticky_note_2" size={14} />
                          </button>
                        )}
                        <span
                          className={`font-title font-num text-title-md tabular-nums ${
                            isPaid
                              ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant line-through'
                              : 'text-light-on-surface dark:text-dark-on-surface'
                          }`}
                        >
                          {formatMoney(amountInfo.convertedAmount, currency, lang)}
                        </span>
                      </div>

                      {amountInfo.isConverted && (
                        <span className="font-num text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums -mt-0.5">
                          {formatMoney(
                            amountInfo.originalAmount,
                            amountInfo.originalCurrency,
                            lang
                          )}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          hapticLight();
                          onTogglePaid(item.id, nextYear, nextMonth0);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold transition-all active:scale-95 ${
                          isPaid
                            ? 'accent-pill'
                            : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant/80 dark:border-dark-border'
                        }`}
                      >
                        <AppIcon
                          name={isPaid ? 'check_circle' : 'radio_button_unchecked'}
                          size={13}
                        />
                        <span>{isPaid ? t.paid : t.markPaid}</span>
                      </button>
                    </div>
                  </div>

                  {isExpanded && item.notes && (
                    <div className="animate-popover-enter mx-3 mb-2.5 px-3 py-2 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border">
                      <p className="font-body text-[12px] leading-[18px] text-light-on-surface dark:text-dark-on-surface">
                        {item.notes}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <PausedSection
          items={pausedItems}
          lang={lang}
          currency={currency}
          usdToSarRate={usdToSarRate}
          customRates={customRates}
          onEditItem={onEditItem}
          onResumeItem={onTogglePause}
        />
      </section>
    </div>
  );
};

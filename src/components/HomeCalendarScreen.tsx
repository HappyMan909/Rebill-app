import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  BillingCycle,
  Category,
  CycleFilter,
  Language,
  PaidRecords,
  PaymentMethod,
  SubscriptionItem,
  ThemeMode,
  UpcomingSortBy,
} from '../types';
import { getCategoryTheme } from '../data/palette';
import {
  buildCalendarGrid,
  calculateHeroMetrics,
  getActivePrepaidEntries,
  getEffectiveEndDate,
  getEffectiveStartDate,
  getItemDisplayAmount,
  getMonthOccurrences,
  getPrepaidDaysRemaining,
  getUpcomingEntries,
  isInstallmentCycle,
  isItemActive,
  isItemCompleted,
  resolveItemPaymentMethod,
  type MonthOccurrence,
  type UpcomingBucket,
  type UpcomingEntry,
} from '../utils/calculations';
import { hapticLight, hapticSelection, hapticSuccess } from '../utils/haptics';
import {
  formatDayMonth,
  formatFullDate,
  formatMoney,
  getCycleLabel,
  getDefaultCategoryName,
  getMonthName,
  getMonthNames,
  getPaymentMethodName,
  getTranslations,
  getWeekdayLabels,
  isRtlLanguage,
} from '../utils/i18n';
import { formatCountdownLabel } from '../utils/widgetBridge';
import { AnimatedMoney } from './AnimatedMoney';
import { AppIcon } from './AppIcon';
import { BrandLogo } from './BrandLogo';
import { GpuProgressBar } from './GpuProgressBar';
import { PausedSection } from './PausedSection';

interface HomeCalendarScreenProps {
  items: SubscriptionItem[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  paidRecords: PaidRecords;
  lang: Language;
  currency: string;
  usdToSarRate: number;
  customRates?: Record<string, number>;
  weekStartsOnSunday: boolean;
  theme: ThemeMode;
  onQuickToggleTheme: () => void;
  onEditItem: (item: SubscriptionItem) => void;
  onRenewItem: (item: SubscriptionItem) => void;
  onTogglePaid: (itemId: string, year: number, month0: number) => void;
  onTogglePause: (itemId: string) => void;
  onAddClick?: () => void;
  selectedDay: number | null;
  onSelectDay: (day: number | null) => void;
}

const SPIRAL_RINGS = Array.from({ length: 10 }, (_, i) => i);

function getCycleBadgeClass(cycle: BillingCycle): string {
  if (cycle === 'yearly' || cycle === 'quarterly' || cycle === 'semi_annual') {
    return 'bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark';
  }
  if (cycle === 'prepaid') {
    return 'bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark';
  }
  if (isInstallmentCycle(cycle)) {
    return 'bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark';
  }
  return 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant';
}

export const HomeCalendarScreen: React.FC<HomeCalendarScreenProps> = ({
  items,
  categories,
  paymentMethods,
  paidRecords,
  lang,
  currency,
  usdToSarRate,
  customRates,
  weekStartsOnSunday,
  theme,
  onQuickToggleTheme,
  onEditItem,
  onRenewItem,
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
  const [sortBy, setSortBy] = useState<UpcomingSortBy>('date');
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [hidePaid, setHidePaid] = useState(false);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [monthNavDir, setMonthNavDir] = useState<'forward' | 'backward' | null>(null);
  const [justPaidIds, setJustPaidIds] = useState<Record<string, boolean>>({});
  const paidTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = paidTimersRef.current;
    return () => {
      for (const timerId of Object.values(timers)) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const handleTogglePaidWithFeedback = (
    itemId: string,
    year: number,
    month0: number,
    currentlyPaid: boolean
  ) => {
    if (currentlyPaid) {
      hapticLight();
    } else {
      hapticSuccess();
      setJustPaidIds((prev) => ({ ...prev, [itemId]: true }));
      if (paidTimersRef.current[itemId]) {
        window.clearTimeout(paidTimersRef.current[itemId]);
      }
      paidTimersRef.current[itemId] = window.setTimeout(() => {
        setJustPaidIds((prev) => {
          const next = { ...prev };
          delete next[itemId];
          return next;
        });
        delete paidTimersRef.current[itemId];
      }, 320);
    }
    onTogglePaid(itemId, year, month0);
  };

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      map.set(cat.id, getDefaultCategoryName(cat.id, cat.nameAr, cat.nameEn, lang));
    }
    return map;
  }, [categories, lang]);

  const sortOptions = useMemo(
    (): { id: UpcomingSortBy; label: string; icon: string }[] => [
      { id: 'date', label: t.byDate, icon: 'calendar_today' },
      { id: 'amount_desc', label: t.byAmount, icon: 'arrow_downward' },
      { id: 'amount_asc', label: t.byAmountAsc, icon: 'arrow_upward' },
      { id: 'name_asc', label: t.byName, icon: 'sort_by_alpha' },
      { id: 'category', label: t.byCategory, icon: 'grid_view' },
      { id: 'cycle', label: t.byCycle, icon: 'event_repeat' },
    ],
    [t]
  );

  const activeSortOption =
    sortOptions.find((opt) => opt.id === sortBy) || sortOptions[0];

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

  const activePrepaidEntries = useMemo(
    () =>
      cycleFilter === 'prepaid'
        ? getActivePrepaidEntries(items)
        : cycleFilter === 'all'
        ? getActivePrepaidEntries(items, viewYear, viewMonth0)
        : [],
    [items, cycleFilter, viewYear, viewMonth0]
  );

  const prepaidUpfrontTotal = useMemo(
    () =>
      activePrepaidEntries.reduce(
        (sum, entry) =>
          sum +
          getItemDisplayAmount(entry.item, currency, usdToSarRate, customRates)
            .convertedAmount,
        0
      ),
    [activePrepaidEntries, currency, usdToSarRate, customRates]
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
        customRates,
        categoryNameMap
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
      categoryNameMap,
    ]
  );

  // Inactive items: paused, expired prepaid passes, and completed installment plans
  const archivedItems = useMemo(() => items.filter((it) => !isItemActive(it)), [items]);

  const weekdays = useMemo(
    () => getWeekdayLabels(lang, weekStartsOnSunday),
    [lang, weekStartsOnSunday]
  );
  const shortMonths = useMemo(() => getMonthNames(lang, true), [lang]);

  const selectedDayItems = selectedDay !== null ? occurrencesByDay.get(selectedDay) || [] : [];
  const selectedDayTotal = selectedDayItems.reduce(
    (sum, o) =>
      o.isPrepaidExpiry
        ? sum
        : sum + getItemDisplayAmount(o.item, currency, usdToSarRate, customRates).convertedAmount,
    0
  );

  const goPrevMonth = () => {
    hapticSelection();
    setSelectedDay(null);
    setMonthNavDir('backward');
    if (viewMonth0 === 0) {
      setViewYear((y) => y - 1);
      setViewMonth0(11);
    } else {
      setViewMonth0((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    hapticSelection();
    setSelectedDay(null);
    setMonthNavDir('forward');
    if (viewMonth0 === 11) {
      setViewYear((y) => y + 1);
      setViewMonth0(0);
    } else {
      setViewMonth0((m) => m + 1);
    }
  };

  const goToday = () => {
    hapticSelection();
    const curIndex = viewYear * 12 + viewMonth0;
    const todayIndex = now.getFullYear() * 12 + now.getMonth();
    if (todayIndex !== curIndex) {
      setMonthNavDir(todayIndex > curIndex ? 'forward' : 'backward');
    }
    setSelectedDay(null);
    setViewYear(now.getFullYear());
    setViewMonth0(now.getMonth());
    setShowMonthPicker(false);
  };

  const heroSubtitle =
    cycleFilter === 'prepaid'
      ? t.remainingPrepaid
      : hero.totalCount > 0 && hero.remainingAmount === 0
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

  // Determine if we should show clean visual bucket headers (when sorted by date)
  const groupedByBucket = useMemo(() => {
    if (sortBy !== 'date') return null;
    const groups: { bucket: UpcomingBucket; label: string; entries: UpcomingEntry[] }[] = [];
    const upcomingList = upcomingEntries.filter((e) => e.bucket === 'upcoming');
    const overdueList = upcomingEntries.filter((e) => e.bucket === 'overdue');
    const paidList = upcomingEntries.filter((e) => e.bucket === 'paid');

    if (upcomingList.length > 0) {
      groups.push({ bucket: 'upcoming', label: t.upcomingNextGroup, entries: upcomingList });
    }
    if (overdueList.length > 0) {
      groups.push({ bucket: 'overdue', label: t.overdueGroup, entries: overdueList });
    }
    if (paidList.length > 0) {
      groups.push({ bucket: 'paid', label: t.paidGroup, entries: paidList });
    }
    return groups;
  }, [sortBy, upcomingEntries, t]);

  const renderBillRow = (entry: UpcomingEntry) => {
    const { item, nextYear, nextMonth0, nextDay, daysUntil, isPaid, isOverdue, installmentNumber } =
      entry;
    const amountInfo = getItemDisplayAmount(item, currency, usdToSarRate, customRates);
    const isExpanded = expandedRowId === item.id;
    const completedInst = isItemCompleted(item);
    const resolvedPm = resolveItemPaymentMethod(item, paymentMethods);
    const pmLabel = resolvedPm
      ? getPaymentMethodName(resolvedPm, lang)
      : item.paymentMethod;
    const pmSwatch = resolvedPm ? getCategoryTheme(resolvedPm.color).swatchBg : '';

    return (
      <div key={item.id} className="flex flex-col">
        <div className="flex items-center justify-between p-2.5 sm:p-3 gap-2.5 hover:bg-light-surface-container-low/50 dark:hover:bg-dark-card-low/60 rounded-xl transition-colors">
          <button
            type="button"
            onClick={() => onEditItem(item)}
            className="flex items-center gap-3 min-w-0 flex-1 text-start press-card rounded-lg"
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
                  className={`px-2 py-0.5 rounded-full font-label text-[10px] font-semibold ${getCycleBadgeClass(
                    item.cycle
                  )}`}
                >
                  {getCycleLabel(item.cycle, lang)}
                </span>
                {isOverdue && (
                  <span className="px-2 py-0.5 rounded-full bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark font-label text-[10px] font-semibold">
                    {t.overdueBadge}
                  </span>
                )}
                {completedInst && (
                  <span className="px-2 py-0.5 rounded-full accent-pill font-label text-[10px] font-semibold">
                    {t.completedBadge}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {formatDayMonth(nextYear, nextMonth0, nextDay, lang, true)}
                </p>
                {!isPaid && !isOverdue && isViewingTodayMonth && (
                  <span className="px-1.5 py-0 rounded-full accent-pill font-label text-[10px] font-semibold">
                    {formatCountdownLabel(daysUntil, lang)}
                  </span>
                )}
                {isInstallmentCycle(item.cycle) &&
                  item.totalInstallments &&
                  item.totalInstallments > 0 && (
                    <span className="px-1.5 py-0 rounded-full bg-coral-tint-light dark:bg-coral-tint-dark text-coral-light dark:text-coral-dark font-label text-[10px] tabular-nums">
                      {t.installmentProgress(
                        installmentNumber ?? (item.paidInstallments || 0),
                        item.totalInstallments
                      )}
                    </span>
                  )}
                {pmLabel && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0 rounded-full bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/50 dark:border-dark-border font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {pmSwatch && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${pmSwatch}`} />}
                    <span>{pmLabel}</span>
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
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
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
              onClick={() =>
                handleTogglePaidWithFeedback(item.id, nextYear, nextMonth0, isPaid)
              }
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold press-scale ${
                isPaid
                  ? 'accent-pill'
                  : isOverdue
                  ? 'bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark border border-coral/25 dark:border-coral-dark/30'
                  : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-border'
              }`}
            >
              <span
                key={isPaid && justPaidIds[item.id] ? 'checked-anim' : 'steady'}
                className={
                  isPaid && justPaidIds[item.id]
                    ? 'inline-flex items-center justify-center animate-check-reveal'
                    : 'inline-flex items-center justify-center'
                }
              >
                <AppIcon
                  name={isPaid ? 'check_circle' : 'radio_button_unchecked'}
                  size={13}
                />
              </span>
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
  };

  return (
    <div className="min-h-screen max-w-md mx-auto px-5 pt-safe-top pb-safe-nav flex flex-col gap-5">
      {/* Perfectly Centered 3-Column Header */}
      <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="flex items-center justify-start gap-1.5">
          <button
            type="button"
            onClick={onQuickToggleTheme}
            aria-label={t.themeLabel}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-border press-scale hover:bg-light-surface-container-low dark:hover:bg-dark-card-low shrink-0"
          >
            <AppIcon name={themeIcon} size={18} />
          </button>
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
            className={`inline-flex items-center justify-center w-10 h-10 rounded-full border press-scale shrink-0 ${
              showFiltersPanel || hidePaid
                ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-dark-on-surface dark:text-dark-surface dark:border-dark-on-surface'
                : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border hover:bg-light-surface-container-low dark:hover:bg-dark-card-low'
            }`}
          >
            <AppIcon name="tune" size={18} />
          </button>
        </div>
      </header>

      {/* Expandable Filter Options Strip */}
      {showFiltersPanel && (
        <div className="animate-popover-enter -mt-2 flex flex-col gap-2.5 p-3 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.sortByLabel}
            </span>
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setHidePaid((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm transition-colors ${
                hidePaid
                  ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
                  : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface'
              }`}
            >
              <AppIcon name={hidePaid ? 'visibility_off' : 'check_circle'} size={14} />
              {hidePaid ? t.showPaid : t.hidePaid}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {sortOptions.map((opt) => {
              const active = sortBy === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setSortBy(opt.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full font-label text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
                      : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  <AppIcon name={opt.icon} size={13} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Hero Metric + Segmented Pill Toggle */}
      <section className="flex flex-col items-center text-center gap-2">
        <div className="flex flex-col items-center">
          <p className="font-display font-num text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums">
            <AnimatedMoney
              value={
                cycleFilter === 'prepaid' ? prepaidUpfrontTotal : hero.remainingAmount
              }
              currency={currency}
              lang={lang}
            />
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            {heroSubtitle}
          </p>
          {cycleFilter !== 'prepaid' && hero.totalCount > 0 && (
            <div className="mt-2 flex flex-col items-center gap-1.5">
              {hero.paidCount > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full accent-pill font-label text-[11px] font-semibold tabular-nums">
                  <AppIcon name="check_circle" size={14} />
                  <span>
                    {hero.paidCount}/{hero.totalCount} {t.paidOfTotal}{' '}
                    <AnimatedMoney
                      value={hero.totalMonthAmount}
                      currency={currency}
                      lang={lang}
                      className="font-num"
                    />
                  </span>
                </div>
              )}
              <GpuProgressBar
                percent={
                  hero.totalMonthAmount > 0
                    ? Math.round((hero.paidAmount / hero.totalMonthAmount) * 100)
                    : 0
                }
                isRtl={isRtl}
                trackClassName="w-36 h-1 rounded-full bg-light-surface-container dark:bg-dark-card-low"
                fillClassName="bg-mint dark:bg-mint-dark"
              />
            </div>
          )}
        </div>

        {/* Billing Cycle Filter Segmented Pill */}
        <div className="mt-1 max-w-full overflow-x-auto no-scrollbar">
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
                { id: 'prepaid', label: t.filterPrepaid },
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
                    hapticSelection();
                    setCycleFilter(tab.id);
                    setSelectedDay(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-full press-scale whitespace-nowrap ${
                    active
                      ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm dark:shadow-none'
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
        <div
          className="absolute top-0 left-5 right-5 z-20 flex items-center justify-between pointer-events-none"
          aria-hidden="true"
        >
          {SPIRAL_RINGS.map((idx) => (
            <div key={idx} className="flex flex-col items-center">
              <div className="w-2.5 h-5 rounded-full bg-gradient-to-b from-light-surface-container-lowest via-light-outline to-light-on-surface-variant dark:from-[#3A3A40] dark:via-[#242428] dark:to-[#111111] shadow-sm dark:shadow-none border border-light-outline-variant dark:border-[#323236]" />
              <div className="w-3 h-1.5 -mt-1 rounded-full bg-light-surface-container-high dark:bg-[#000000]" />
            </div>
          ))}
        </div>

        <article className="relative overflow-x-clip rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card pt-7 pb-5 px-3.5 shadow-rema-card dark:shadow-none border border-light-outline-variant dark:border-dark-border transition-colors duration-200">
          {/* Month / Year Header + Current Month Badge / Quick Return Pill */}
          <header className="flex flex-col gap-2 mb-4 px-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-wrap">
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

                {isViewingTodayMonth ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark border border-mint/20 dark:border-mint-dark/25 font-label text-[11px] font-semibold whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-mint dark:bg-mint-dark" />
                    <span>{t.currentMonthBadge}</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={goToday}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark border border-blue/20 dark:border-blue-dark/25 font-label text-[11px] font-semibold whitespace-nowrap press-scale"
                  >
                    <AppIcon name="restart_alt" size={13} />
                    <span>{t.returnToCurrentMonth}</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-card-low press-scale"
                >
                  <AppIcon name={isRtl ? 'chevron_right' : 'chevron_left'} size={18} />
                </button>
                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-card-low press-scale"
                >
                  <AppIcon name={isRtl ? 'chevron_left' : 'chevron_right'} size={18} />
                </button>
              </div>
            </div>
          </header>

          {/* Inline Month & Year Quick-Jumper */}
          {showMonthPicker && (
            <div className="animate-popover-enter mb-4 p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/70 dark:border-dark-border flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    hapticSelection();
                    setMonthNavDir('backward');
                    setViewYear((y) => y - 1);
                  }}
                  className="w-8 h-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center press-scale"
                >
                  <AppIcon name={isRtl ? 'chevron_right' : 'chevron_left'} size={16} />
                </button>
                <span className="font-headline font-num text-title-md tabular-nums">
                  {viewYear}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    hapticSelection();
                    setMonthNavDir('forward');
                    setViewYear((y) => y + 1);
                  }}
                  className="w-8 h-8 rounded-full bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center press-scale"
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
                      hapticSelection();
                      if (idx !== viewMonth0) {
                        setMonthNavDir(idx > viewMonth0 ? 'forward' : 'backward');
                      }
                      setViewMonth0(idx);
                      setSelectedDay(null);
                      setShowMonthPicker(false);
                    }}
                    className={`py-1.5 px-1 rounded-lg font-label text-[12px] press-scale truncate ${
                      idx === viewMonth0
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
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
              key={`day-${viewYear}-${viewMonth0}-${selectedDay}`}
              className="animate-day-card-enter relative z-30 mb-3 rounded-xl bg-light-surface-container-lowest dark:bg-[#161618] p-4 shadow-rema-popover dark:shadow-none border border-light-outline-variant dark:border-[#2A2A2E]"
              role="region"
              aria-label={t.renewalsOnDay}
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-light-outline-variant/70 dark:border-dark-border">
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {formatDayMonth(viewYear, viewMonth0, selectedDay, lang)}
                </span>
                <div className="flex items-center gap-2">
                  {selectedDayTotal > 0 && (
                    <span className="font-title font-num text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      <AnimatedMoney
                        value={selectedDayTotal}
                        currency={currency}
                        lang={lang}
                      />
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      hapticLight();
                      setSelectedDay(null);
                    }}
                    aria-label={t.close}
                    className="w-6 h-6 rounded-full bg-light-surface-container-low dark:bg-dark-card-high text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center press-scale"
                  >
                    <AppIcon name="close" size={14} />
                  </button>
                </div>
              </div>

              <ul className="flex flex-col gap-2.5">
                {selectedDayItems.map(({ item, isPaid, isPrepaidExpiry }) => {
                  const amountInfo = getItemDisplayAmount(
                    item,
                    currency,
                    usdToSarRate,
                    customRates
                  );
                  const prepaidDays = isPrepaidExpiry ? getPrepaidDaysRemaining(item) : 0;
                  const resolvedPmPop = resolveItemPaymentMethod(item, paymentMethods);
                  const pmLabelPop = resolvedPmPop
                    ? getPaymentMethodName(resolvedPmPop, lang)
                    : item.paymentMethod;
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
                                  !isPrepaidExpiry && isPaid
                                    ? 'line-through text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                    : 'text-light-on-surface dark:text-dark-on-surface'
                                }`}
                              >
                                {item.name}
                              </p>
                              {isPrepaidExpiry && (
                                <span className="px-1.5 py-0 rounded-full bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark font-label text-[9px] font-semibold">
                                  {t.cyclePrepaid}
                                </span>
                              )}
                            </div>
                            {isPrepaidExpiry ? (
                              <span className="block mt-0.5 font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                {t.paidUpfrontBadge(
                                  formatMoney(amountInfo.convertedAmount, currency, lang)
                                )}{' '}
                                •{' '}
                                {prepaidDays <= 0
                                  ? t.expiresTodayLabel
                                  : t.daysLeftLabel(prepaidDays)}
                              </span>
                            ) : (
                              pmLabelPop && (
                                <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0 rounded-full bg-light-surface-container-low dark:bg-dark-card-high font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                  {resolvedPmPop && (
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                        getCategoryTheme(resolvedPmPop.color).swatchBg
                                      }`}
                                    />
                                  )}
                                  <span>{pmLabelPop}</span>
                                </span>
                              )
                            )}
                          </div>
                        </button>

                        {!isPrepaidExpiry && (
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
                              onClick={() =>
                                handleTogglePaidWithFeedback(
                                  item.id,
                                  viewYear,
                                  viewMonth0,
                                  isPaid
                                )
                              }
                              title={isPaid ? t.paid : t.markPaid}
                              aria-label={isPaid ? t.paid : t.markPaid}
                              className={`w-6 h-6 rounded-full inline-flex items-center justify-center press-scale ${
                                isPaid
                                  ? 'accent-pill'
                                  : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-border'
                              }`}
                            >
                              <span
                                key={isPaid && justPaidIds[item.id] ? 'pop-check' : 'idle-check'}
                                className={
                                  isPaid && justPaidIds[item.id]
                                    ? 'inline-flex items-center justify-center animate-check-reveal'
                                    : 'inline-flex items-center justify-center'
                                }
                              >
                                <AppIcon name="check" size={14} strokeWidth={2.5} />
                              </span>
                            </button>
                          </div>
                        )}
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
          <div
            key={`${viewYear}-${viewMonth0}`}
            className={`grid grid-cols-7 gap-y-2 text-center items-center ${
              monthNavDir === 'forward'
                ? 'animate-slide-forward'
                : monthNavDir === 'backward'
                ? 'animate-slide-backward'
                : ''
            }`}
          >
            {calendarCells.map((cell) => {
              const dayOccs = cell.isCurrentMonth
                ? occurrencesByDay.get(cell.day) || []
                : [];
              const hasRenewals = dayOccs.length > 0;
              const isSelected = cell.isCurrentMonth && selectedDay === cell.day;
              const onlyPrepaid = hasRenewals && dayOccs.every((o) => o.isPrepaidExpiry);
              const billableOccs = dayOccs.filter((o) => !o.isPrepaidExpiry);
              const allBillablePaid =
                billableOccs.length > 0 && billableOccs.every((o) => o.isPaid);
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
                    onClick={() => {
                      hapticSelection();
                      setSelectedDay(null);
                    }}
                    className="h-12 flex items-center justify-center press-scale"
                    aria-label={`${cell.day}, selected`}
                    aria-pressed="true"
                  >
                    <span className="animate-day-select w-9 h-9 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface inline-flex items-center justify-center font-num font-bold text-body-md tabular-nums ring-2 ring-light-primary/25 dark:ring-dark-on-surface/30 ring-offset-2 ring-offset-light-surface-container-lowest dark:ring-offset-dark-card">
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
                      hapticSelection();
                      setSelectedDay(cell.day);
                    }}
                    className="relative h-12 flex items-center justify-center press-scale"
                    aria-label={`${cell.day}: ${dayOccs.map((d) => d.item.name).join(', ')}`}
                  >
                    <div
                      className={`relative inline-flex ${
                        allBillablePaid && !onlyPrepaid ? 'opacity-60' : ''
                      } ${
                        cell.isToday
                          ? 'ring-2 ring-light-primary dark:ring-dark-on-surface ring-offset-1 dark:ring-offset-dark-card rounded-sm'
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
                        <span className="absolute -top-1 -start-1 min-w-[16px] h-[16px] px-1 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface font-num text-[9px] font-bold inline-flex items-center justify-center shadow-sm dark:shadow-none border border-light-surface-container-lowest dark:border-dark-card">
                          +{extraCount}
                        </span>
                      )}

                      {onlyPrepaid && extraCount === 0 && (
                        <span className="absolute -top-1 -start-1 w-4 h-4 rounded-full bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark inline-flex items-center justify-center border border-light-surface-container-lowest dark:border-dark-card">
                          <AppIcon name="hourglass_top" size={9} strokeWidth={2.6} />
                        </span>
                      )}

                      {!onlyPrepaid && allBillablePaid && extraCount === 0 && (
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

      {/* Upcoming / Monthly Bills Section */}
      {cycleFilter !== 'prepaid' && (
        <section className="flex flex-col gap-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
              {t.upcoming}
            </h2>
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setShowSortMenu((v) => !v);
              }}
              aria-expanded={showSortMenu}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors ${
                showSortMenu || sortBy !== 'date'
                  ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-dark-on-surface dark:text-dark-surface dark:border-dark-on-surface'
                  : 'bg-light-surface-container-lowest dark:bg-dark-card border-light-outline-variant dark:border-dark-border text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              <AppIcon name={activeSortOption.icon} size={14} />
              <span>{activeSortOption.label}</span>
              <AppIcon
                name="expand_more"
                size={14}
                className={`transition-transform ${showSortMenu ? 'rotate-180' : ''}`}
              />
            </button>
          </header>

          {showSortMenu && (
            <div className="animate-popover-enter grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none">
              {sortOptions.map((opt) => {
                const active = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      hapticLight();
                      setSortBy(opt.id);
                      setShowSortMenu(false);
                    }}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl font-label text-[12px] font-semibold transition-colors ${
                      active
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface shadow-xs dark:shadow-none'
                        : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-card-high'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <AppIcon name={opt.icon} size={14} />
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {active && <AppIcon name="check" size={14} strokeWidth={2.5} />}
                  </button>
                );
              })}
            </div>
          )}

          {upcomingEntries.length === 0 ? (
            items.length === 0 ? (
              <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-6 text-center border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none flex flex-col items-center gap-2.5">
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
                    className="mt-2 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface font-label text-label-md shadow-sm dark:shadow-none press-scale"
                  >
                    <AppIcon name="add" size={17} strokeWidth={2.4} />
                    <span>{t.addFirstSubscription}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-6 text-center border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none flex flex-col items-center gap-2">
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
          ) : groupedByBucket && groupedByBucket.length > 0 ? (
            <div className="flex flex-col gap-3">
              {groupedByBucket.map((group) => (
                <div
                  key={group.bucket}
                  className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-2 shadow-rema-card dark:shadow-none border border-light-outline-variant dark:border-dark-border flex flex-col"
                >
                  {(groupedByBucket.length > 1 || group.bucket === 'overdue') && (
                    <div className="flex items-center justify-between px-3 pt-1.5 pb-1">
                      <span
                        className={`font-label text-[11px] font-bold tracking-tight ${
                          group.bucket === 'overdue'
                            ? 'text-coral-light dark:text-coral-dark'
                            : group.bucket === 'paid'
                            ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            : 'text-light-on-surface dark:text-dark-on-surface'
                        }`}
                      >
                        {group.label}
                      </span>
                      <span className="font-num text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {group.entries.length}
                      </span>
                    </div>
                  )}
                  <div className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant">
                    {group.entries.map(renderBillRow)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-2 shadow-rema-card dark:shadow-none border border-light-outline-variant dark:border-dark-border flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant">
              {upcomingEntries.map(renderBillRow)}
            </div>
          )}
        </section>
      )}

      {/* Prepaid Passes Reference Section (Paid Upfront — Zero Monthly Due Pollution) */}
      {(activePrepaidEntries.length > 0 || cycleFilter === 'prepaid') && (
        <section className="flex flex-col gap-2.5">
          <header className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {t.prepaidSectionTitle}
              </h2>
              <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.prepaidReferenceSubtitle}
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark font-num text-[11px] font-bold tabular-nums">
              {activePrepaidEntries.length}
            </span>
          </header>

          {activePrepaidEntries.length === 0 ? (
            <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-5 text-center border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none">
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.noUpcoming}
              </p>
            </div>
          ) : (
            <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-2 shadow-rema-card dark:shadow-none border border-light-outline-variant dark:border-dark-border flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant">
              {activePrepaidEntries.map(({ item, startDate, endDate, daysRemaining }) => {
                const amountInfo = getItemDisplayAmount(
                  item,
                  currency,
                  usdToSarRate,
                  customRates
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onEditItem(item)}
                    className="flex items-center justify-between p-2.5 sm:p-3 gap-2.5 hover:bg-light-surface-container-low/50 dark:hover:bg-dark-card-low/60 rounded-xl press-card text-start"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <BrandLogo
                        name={item.name}
                        website={item.website}
                        logoMode={item.logoMode}
                        brandColor={item.brandColor}
                        brandTextColor={item.brandTextColor}
                        brandShort={item.brandShort}
                        customBadge={item.customBadge}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {item.name}
                          </p>
                          <span className="px-2 py-0.5 rounded-full bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark font-label text-[10px] font-semibold">
                            {t.cyclePrepaid}
                          </span>
                        </div>
                        <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 tabular-nums">
                          {t.expiresOnLabel(formatFullDate(endDate || getEffectiveEndDate(item) || '', lang))} •{' '}
                          <strong className="text-light-on-surface dark:text-dark-on-surface">
                            {daysRemaining <= 0
                              ? t.expiresTodayLabel
                              : t.daysLeftLabel(daysRemaining)}
                          </strong>
                        </p>
                        <p className="font-label text-[10px] text-light-on-surface-variant/85 dark:text-dark-on-surface-variant/85 mt-0.5 tabular-nums">
                          {t.purchasedOnLabel(formatFullDate(startDate || getEffectiveStartDate(item), lang))}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="px-2.5 py-1 rounded-full accent-pill font-label font-num text-[11px] font-bold tabular-nums">
                        {t.paidUpfrontBadge(
                          formatMoney(amountInfo.convertedAmount, currency, lang)
                        )}
                      </span>
                      {amountInfo.isConverted && (
                        <span className="font-num text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {formatMoney(
                            amountInfo.originalAmount,
                            amountInfo.originalCurrency,
                            lang
                          )}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Paused, Completed & Expired Section */}
      <PausedSection
        items={archivedItems}
        lang={lang}
        currency={currency}
        usdToSarRate={usdToSarRate}
        customRates={customRates}
        onEditItem={onEditItem}
        onResumeItem={onTogglePause}
        onRenewItem={onRenewItem}
      />
    </div>
  );
};

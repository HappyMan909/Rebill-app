import { getRateToUsd } from '../data/currencies';
import type { Category, CycleFilter, PaidRecords, SubscriptionItem } from '../types';

export function isItemActive(item: SubscriptionItem): boolean {
  return item.status !== 'paused';
}

export function getMonthKey(year: number, monthIndex0: number): string {
  return `${year}-${String(monthIndex0 + 1).padStart(2, '0')}`;
}

export function getPaidKey(itemId: string, year: number, monthIndex0: number): string {
  return `${itemId}::${getMonthKey(year, monthIndex0)}`;
}

export function isItemPaidInMonth(
  paidRecords: PaidRecords,
  itemId: string,
  year: number,
  monthIndex0: number
): boolean {
  return Boolean(paidRecords[getPaidKey(itemId, year, monthIndex0)]);
}

export function parseIsoDate(iso: string): { year: number; month0: number; day: number } {
  const parts = iso.split('-').map(Number);
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    return { year: parts[0], month0: parts[1] - 1, day: parts[2] };
  }
  const now = new Date();
  return { year: now.getFullYear(), month0: now.getMonth(), day: now.getDate() };
}

/**
 * Converts between any of the 40 supported currencies using USD as base pivot,
 * honoring custom USD->SAR rate and any custom user rates.
 */
export function convertCurrencyValue(
  amount: number,
  itemCurrency: string | undefined,
  appCurrency: string,
  usdToSarRate = 3.75,
  customRates?: Record<string, number>
): number {
  const from = itemCurrency || appCurrency;
  if (from === appCurrency) return amount;
  const fromRate = getRateToUsd(from, usdToSarRate, customRates);
  const toRate = getRateToUsd(appCurrency, usdToSarRate, customRates);
  if (!fromRate || !toRate) return amount;
  return (amount / fromRate) * toRate;
}

export interface ConvertedAmountInfo {
  convertedAmount: number;
  originalAmount: number;
  originalCurrency: string;
  isConverted: boolean;
}

export function getItemDisplayAmount(
  item: SubscriptionItem,
  appCurrency: string,
  usdToSarRate = 3.75,
  customRates?: Record<string, number>
): ConvertedAmountInfo {
  const origCur = item.currency || appCurrency;
  const converted = convertCurrencyValue(
    item.amount,
    origCur,
    appCurrency,
    usdToSarRate,
    customRates
  );
  return {
    convertedAmount: converted,
    originalAmount: item.amount,
    originalCurrency: origCur,
    isConverted: origCur !== appCurrency,
  };
}

export function matchesCycleFilter(item: SubscriptionItem, filter: CycleFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'monthly') return item.cycle === 'monthly';
  if (filter === 'yearly') return item.cycle === 'yearly';
  return true;
}

export function getOccurrenceDayInMonth(
  item: SubscriptionItem,
  year: number,
  monthIndex0: number
): number | null {
  if (!isItemActive(item)) return null;
  const { month0: anchorMonth0, day: anchorDay } = parseIsoDate(item.renewalDate);
  const daysInTargetMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const clampedDay = Math.min(anchorDay, daysInTargetMonth);

  if (item.cycle === 'yearly') {
    return anchorMonth0 === monthIndex0 ? clampedDay : null;
  }

  return clampedDay;
}

export interface MonthOccurrence {
  item: SubscriptionItem;
  year: number;
  month0: number;
  day: number;
  isPaid: boolean;
}

export function getMonthOccurrences(
  items: SubscriptionItem[],
  paidRecords: PaidRecords,
  year: number,
  monthIndex0: number,
  filter: CycleFilter = 'all',
  appCurrency = 'SAR',
  usdToSarRate = 3.75,
  customRates?: Record<string, number>
): MonthOccurrence[] {
  const result: MonthOccurrence[] = [];
  for (const item of items) {
    if (!isItemActive(item)) continue;
    if (!matchesCycleFilter(item, filter)) continue;
    const day = getOccurrenceDayInMonth(item, year, monthIndex0);
    if (day !== null) {
      result.push({
        item,
        year,
        month0: monthIndex0,
        day,
        isPaid: isItemPaidInMonth(paidRecords, item.id, year, monthIndex0),
      });
    }
  }
  result.sort(
    (a, b) =>
      a.day - b.day ||
      getItemDisplayAmount(b.item, appCurrency, usdToSarRate, customRates).convertedAmount -
        getItemDisplayAmount(a.item, appCurrency, usdToSarRate, customRates).convertedAmount
  );
  return result;
}

export interface CalendarCell {
  year: number;
  month0: number;
  day: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  key: string;
}

export function buildCalendarGrid(
  year: number,
  monthIndex0: number,
  weekStartsOnSunday: boolean
): CalendarCell[] {
  const today = new Date();
  const tY = today.getFullYear();
  const tM = today.getMonth();
  const tD = today.getDate();

  const firstDayOfMonth = new Date(year, monthIndex0, 1);
  const firstDow = firstDayOfMonth.getDay();
  const offset = weekStartsOnSunday ? firstDow : (firstDow + 6) % 7;

  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const prevMonthDate = new Date(year, monthIndex0, 0);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth0 = prevMonthDate.getMonth();
  const daysInPrevMonth = prevMonthDate.getDate();

  const nextMonthDate = new Date(year, monthIndex0 + 1, 1);
  const nextYear = nextMonthDate.getFullYear();
  const nextMonth0 = nextMonthDate.getMonth();

  const totalCells = Math.ceil((offset + daysInMonth) / 7) * 7;
  const cells: CalendarCell[] = [];

  for (let i = 0; i < totalCells; i++) {
    let cellY = year;
    let cellM0 = monthIndex0;
    let cellD = 1;
    let isCurrentMonth = true;

    if (i < offset) {
      cellY = prevYear;
      cellM0 = prevMonth0;
      cellD = daysInPrevMonth - offset + 1 + i;
      isCurrentMonth = false;
    } else if (i >= offset + daysInMonth) {
      cellY = nextYear;
      cellM0 = nextMonth0;
      cellD = i - (offset + daysInMonth) + 1;
      isCurrentMonth = false;
    } else {
      cellD = i - offset + 1;
    }

    cells.push({
      year: cellY,
      month0: cellM0,
      day: cellD,
      isCurrentMonth,
      isToday: cellY === tY && cellM0 === tM && cellD === tD,
      key: `${cellY}-${cellM0}-${cellD}`,
    });
  }

  return cells;
}

export function calculateMonthlyEquivalent(
  item: SubscriptionItem,
  appCurrency = 'SAR',
  usdToSarRate = 3.75,
  customRates?: Record<string, number>
): number {
  const converted = getItemDisplayAmount(
    item,
    appCurrency,
    usdToSarRate,
    customRates
  ).convertedAmount;
  if (item.cycle === 'yearly') return converted / 12;
  return converted;
}

export interface HeroMetrics {
  remainingAmount: number;
  totalMonthAmount: number;
  paidAmount: number;
  paidCount: number;
  totalCount: number;
}

export function calculateHeroMetrics(
  occurrences: MonthOccurrence[],
  appCurrency = 'SAR',
  usdToSarRate = 3.75,
  customRates?: Record<string, number>
): HeroMetrics {
  let totalMonthAmount = 0;
  let paidAmount = 0;
  let paidCount = 0;

  for (const occ of occurrences) {
    const val = getItemDisplayAmount(
      occ.item,
      appCurrency,
      usdToSarRate,
      customRates
    ).convertedAmount;
    totalMonthAmount += val;
    if (occ.isPaid) {
      paidAmount += val;
      paidCount += 1;
    }
  }

  return {
    remainingAmount: Math.max(0, totalMonthAmount - paidAmount),
    totalMonthAmount,
    paidAmount,
    paidCount,
    totalCount: occurrences.length,
  };
}

export interface UpcomingEntry {
  item: SubscriptionItem;
  nextYear: number;
  nextMonth0: number;
  nextDay: number;
  daysUntil: number;
  isPaid: boolean;
}

export function getUpcomingEntries(
  items: SubscriptionItem[],
  paidRecords: PaidRecords,
  filter: CycleFilter,
  viewYear: number,
  viewMonth0: number,
  sortBy: 'date' | 'amount' = 'date',
  hidePaid = false,
  appCurrency = 'SAR',
  usdToSarRate = 3.75,
  customRates?: Record<string, number>
): UpcomingEntry[] {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const isViewingCurrentMonth =
    viewYear === now.getFullYear() && viewMonth0 === now.getMonth();

  const entries: UpcomingEntry[] = [];

  for (const item of items) {
    if (!isItemActive(item)) continue;
    if (!matchesCycleFilter(item, filter)) continue;

    if (!isViewingCurrentMonth) {
      const occDay = getOccurrenceDayInMonth(item, viewYear, viewMonth0);
      if (occDay === null) continue;
      const isPaid = isItemPaidInMonth(paidRecords, item.id, viewYear, viewMonth0);
      if (hidePaid && isPaid) continue;
      const dt = new Date(viewYear, viewMonth0, occDay).getTime();
      entries.push({
        item,
        nextYear: viewYear,
        nextMonth0: viewMonth0,
        nextDay: occDay,
        daysUntil: Math.round((dt - todayStart) / 86400000),
        isPaid,
      });
      continue;
    }

    const { month0: anchorMonth0, day: anchorDay } = parseIsoDate(item.renewalDate);
    let targetY = viewYear;
    let targetM0 = viewMonth0;

    if (item.cycle === 'yearly') {
      targetM0 = anchorMonth0;
      const thisYearLastDay = new Date(viewYear, targetM0 + 1, 0).getDate();
      const thisYearDay = Math.min(anchorDay, thisYearLastDay);
      const thisYearDate = new Date(viewYear, targetM0, thisYearDay).getTime();
      const paidThisYear = isItemPaidInMonth(paidRecords, item.id, viewYear, targetM0);
      if (thisYearDate < todayStart && (paidThisYear || targetM0 < viewMonth0)) {
        targetY = viewYear + 1;
      }
    } else {
      const paidThisMonth = isItemPaidInMonth(paidRecords, item.id, viewYear, viewMonth0);
      if (paidThisMonth && hidePaid) {
        continue;
      }
    }

    const lastDay = new Date(targetY, targetM0 + 1, 0).getDate();
    const nextDay = Math.min(anchorDay, lastDay);
    const isPaid = isItemPaidInMonth(paidRecords, item.id, targetY, targetM0);
    if (hidePaid && isPaid) continue;

    const dt = new Date(targetY, targetM0, nextDay).getTime();
    const daysUntil = Math.round((dt - todayStart) / 86400000);

    entries.push({
      item,
      nextYear: targetY,
      nextMonth0: targetM0,
      nextDay,
      daysUntil,
      isPaid,
    });
  }

  entries.sort((a, b) => {
    if (sortBy === 'amount') {
      return (
        getItemDisplayAmount(b.item, appCurrency, usdToSarRate, customRates).convertedAmount -
        getItemDisplayAmount(a.item, appCurrency, usdToSarRate, customRates).convertedAmount
      );
    }
    if (a.isPaid !== b.isPaid) return a.isPaid ? 1 : -1;
    return a.daysUntil - b.daysUntil;
  });

  return entries;
}

export interface MonthlyRhythmPoint {
  year: number;
  month0: number;
  total: number;
  monthlyPart: number;
  yearlyPart: number;
  debtPart: number;
  isSelectedMonth: boolean;
}

export interface CategoryBreakdownEntry {
  category: Category;
  monthlyTotal: number;
  count: number;
  sharePct: number;
}

export interface TopSubscriptionEntry {
  item: SubscriptionItem;
  monthlyEquivalent: number;
  displayAmount: number;
}

export interface InsightsData {
  trueMonthlyCost: number;
  yearlyProjection: number;
  monthlyPlansSum: number;
  yearlyAmortizedSum: number;
  monthlySharePct: number;
  yearlySharePct: number;
  yearlyTotal: number;
  yearlyCount: number;
  debtTotalAmount: number;
  debtPaidAmount: number;
  debtRemainingAmount: number;
  debtPaidPct: number;
  debtCount: number;
  monthlyDebtsSum: number;
  rhythm: MonthlyRhythmPoint[];
  sixMonthAverage: number;
  categoryBreakdown: CategoryBreakdownEntry[];
  topSubscriptions: TopSubscriptionEntry[];
  activeCount: number;
}

export function calculateInsights(
  items: SubscriptionItem[],
  refYear: number,
  refMonth0: number,
  appCurrency = 'SAR',
  usdToSarRate = 3.75,
  categories: Category[] = [],
  customRates?: Record<string, number>
): InsightsData {
  let monthlyPlansSum = 0;
  let yearlyTotal = 0;
  let yearlyCount = 0;
  let debtTotalAmount = 0;
  let debtPaidAmount = 0;
  let debtCount = 0;
  let monthlyDebtsSum = 0;

  const activeItems = items.filter(isItemActive);

  for (const item of activeItems) {
    const convertedAmt = getItemDisplayAmount(
      item,
      appCurrency,
      usdToSarRate,
      customRates
    ).convertedAmount;
    if (item.cycle === 'monthly') {
      monthlyPlansSum += convertedAmt;
    } else if (item.cycle === 'yearly') {
      yearlyTotal += convertedAmt;
      yearlyCount += 1;
    } else if (item.cycle === 'debt') {
      debtCount += 1;
      const rawTotalDebt =
        item.totalDebtAmount && item.totalDebtAmount > 0
          ? item.totalDebtAmount
          : item.amount * (item.totalInstallments || 1);
      const rawPaidDebt = Math.min(rawTotalDebt, Math.max(0, item.paidDebtAmount ?? 0));
      const totalDebt = convertCurrencyValue(
        rawTotalDebt,
        item.currency,
        appCurrency,
        usdToSarRate,
        customRates
      );
      const paidDebt = convertCurrencyValue(
        rawPaidDebt,
        item.currency,
        appCurrency,
        usdToSarRate,
        customRates
      );

      debtTotalAmount += totalDebt;
      debtPaidAmount += paidDebt;
      if (paidDebt < totalDebt) {
        monthlyDebtsSum += convertedAmt;
      }
    }
  }

  const yearlyAmortizedSum = yearlyTotal / 12;
  const trueMonthlyCost = monthlyPlansSum + yearlyAmortizedSum;
  const yearlyProjection = trueMonthlyCost * 12;
  const monthlySharePct =
    trueMonthlyCost > 0 ? Math.round((monthlyPlansSum / trueMonthlyCost) * 100) : 0;
  const yearlySharePct = trueMonthlyCost > 0 ? 100 - monthlySharePct : 0;

  const debtRemainingAmount = Math.max(0, debtTotalAmount - debtPaidAmount);
  const debtPaidPct =
    debtTotalAmount > 0 ? Math.min(100, Math.round((debtPaidAmount / debtTotalAmount) * 100)) : 0;

  // Category Breakdown (monthly equivalent across all active items)
  const totalCatMonthly = activeItems.reduce(
    (s, it) => s + calculateMonthlyEquivalent(it, appCurrency, usdToSarRate, customRates),
    0
  );
  const categoryBreakdown: CategoryBreakdownEntry[] = categories
    .map((cat) => {
      const catItems = activeItems.filter((it) => it.categoryId === cat.id);
      const monthlyTotal = catItems.reduce(
        (s, it) => s + calculateMonthlyEquivalent(it, appCurrency, usdToSarRate, customRates),
        0
      );
      return {
        category: cat,
        monthlyTotal,
        count: catItems.length,
        sharePct: totalCatMonthly > 0 ? Math.round((monthlyTotal / totalCatMonthly) * 100) : 0,
      };
    })
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.monthlyTotal - a.monthlyTotal);

  // Top 3 highest subscriptions by monthly equivalent
  const topSubscriptions: TopSubscriptionEntry[] = activeItems
    .map((item) => ({
      item,
      monthlyEquivalent: calculateMonthlyEquivalent(item, appCurrency, usdToSarRate, customRates),
      displayAmount: getItemDisplayAmount(item, appCurrency, usdToSarRate, customRates)
        .convertedAmount,
    }))
    .sort((a, b) => b.monthlyEquivalent - a.monthlyEquivalent)
    .slice(0, 3);

  // 6-month rhythm
  const rhythm: MonthlyRhythmPoint[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(refYear, refMonth0 - offset, 1);
    const y = d.getFullYear();
    const m0 = d.getMonth();

    let monthlyPart = 0;
    let yearlyPart = 0;
    let debtPart = 0;

    for (const item of activeItems) {
      const convertedAmt = getItemDisplayAmount(
        item,
        appCurrency,
        usdToSarRate,
        customRates
      ).convertedAmount;
      if (item.cycle === 'monthly') {
        monthlyPart += convertedAmt;
      } else if (item.cycle === 'yearly') {
        const { month0: anchorMonth0 } = parseIsoDate(item.renewalDate);
        if (anchorMonth0 === m0) {
          yearlyPart += convertedAmt;
        }
      } else if (item.cycle === 'debt') {
        const total = item.totalDebtAmount ?? 0;
        const paid = item.paidDebtAmount ?? 0;
        if (total === 0 || paid < total || offset === 0) {
          debtPart += convertedAmt;
        }
      }
    }

    rhythm.push({
      year: y,
      month0: m0,
      total: monthlyPart + yearlyPart + debtPart,
      monthlyPart,
      yearlyPart,
      debtPart,
      isSelectedMonth: offset === 0,
    });
  }

  const sixMonthAverage =
    rhythm.length > 0 ? rhythm.reduce((acc, p) => acc + p.total, 0) / rhythm.length : 0;

  return {
    trueMonthlyCost,
    yearlyProjection,
    monthlyPlansSum,
    yearlyAmortizedSum,
    monthlySharePct,
    yearlySharePct,
    yearlyTotal,
    yearlyCount,
    debtTotalAmount,
    debtPaidAmount,
    debtRemainingAmount,
    debtPaidPct,
    debtCount,
    monthlyDebtsSum,
    rhythm,
    sixMonthAverage,
    categoryBreakdown,
    topSubscriptions,
    activeCount: activeItems.length,
  };
}

import { getRateToUsd } from '../data/currencies';
import type {
  BillingCycle,
  Category,
  CycleFilter,
  PaidRecords,
  PaymentMethod,
  SubscriptionItem,
  SubscriptionStatus,
  UpcomingSortBy,
} from '../types';

export function round2(value: number): number {
  return Number((Number.isFinite(value) ? value : 0).toFixed(2));
}

export function formatNumForInput(value: number): string {
  if (!Number.isFinite(value)) return '';
  return String(round2(value));
}

export function toIsoDate(year: number, month0: number, day: number): string {
  const m = String(month0 + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function getTodayIso(now: Date = new Date()): string {
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function isValidIsoDate(iso?: string): iso is string {
  if (!iso || typeof iso !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return false;
  return true;
}

export function parseIsoDate(iso: string): { year: number; month0: number; day: number } {
  if (typeof iso === 'string') {
    const clean = iso.slice(0, 10);
    const parts = clean.split('-').map(Number);
    if (parts.length === 3 && !parts.some(Number.isNaN) && parts[0] > 0 && parts[1] >= 1 && parts[1] <= 12) {
      return { year: parts[0], month0: parts[1] - 1, day: parts[2] };
    }
  }
  const now = new Date();
  return { year: now.getFullYear(), month0: now.getMonth(), day: now.getDate() };
}

export function compareYearMonth(y1: number, m1: number, y2: number, m2: number): number {
  return y1 * 12 + m1 - (y2 * 12 + m2);
}

export function diffMonths(
  startY: number,
  startM0: number,
  targetY: number,
  targetM0: number
): number {
  return (targetY - startY) * 12 + (targetM0 - startM0);
}

export function addMonthsClamped(iso: string, monthsToAdd: number): string {
  const { year, month0, day } = parseIsoDate(iso);
  const totalMonths = year * 12 + month0 + monthsToAdd;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth0 = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(nextYear, nextMonth0 + 1, 0).getDate();
  return toIsoDate(nextYear, nextMonth0, Math.min(day, maxDay));
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  const tA = new Date(a.year, a.month0, a.day).getTime();
  const tB = new Date(b.year, b.month0, b.day).getTime();
  return Math.round((tB - tA) / 86400000);
}

export function isInstallmentCycle(cycle: string): boolean {
  return cycle === 'installment' || cycle === 'debt';
}

export function isPrepaidCycle(cycle: string): boolean {
  return cycle === 'prepaid';
}

export function getEffectiveStartDate(item: SubscriptionItem): string {
  if (isValidIsoDate(item.startDate)) return item.startDate;
  if (isValidIsoDate(item.renewalDate)) return item.renewalDate;
  if (item.createdAt && isValidIsoDate(item.createdAt.slice(0, 10))) {
    return item.createdAt.slice(0, 10);
  }
  return getTodayIso();
}

export function getInstallmentEndDate(item: SubscriptionItem): string | undefined {
  if (!isInstallmentCycle(item.cycle)) return undefined;
  if (item.totalInstallments && item.totalInstallments > 0) {
    const startIso = getEffectiveStartDate(item);
    return addMonthsClamped(startIso, item.totalInstallments - 1);
  }
  return isValidIsoDate(item.endDate) ? item.endDate : undefined;
}

export function getEffectiveEndDate(item: SubscriptionItem): string | undefined {
  if (isPrepaidCycle(item.cycle)) {
    if (isValidIsoDate(item.endDate)) return item.endDate;
    if (isValidIsoDate(item.renewalDate)) return item.renewalDate;
    const months = item.prepaidDurationMonths && item.prepaidDurationMonths > 0 ? item.prepaidDurationMonths : 1;
    return addMonthsClamped(getEffectiveStartDate(item), months);
  }
  if (isInstallmentCycle(item.cycle)) {
    if (item.totalInstallments && item.totalInstallments > 0) {
      return getInstallmentEndDate(item);
    }
    return isValidIsoDate(item.endDate) ? item.endDate : undefined;
  }
  return isValidIsoDate(item.endDate) ? item.endDate : undefined;
}

export function isItemExpired(item: SubscriptionItem, now: Date = new Date()): boolean {
  if (item.status === 'expired') return true;
  if (!isPrepaidCycle(item.cycle)) return false;
  const endIso = getEffectiveEndDate(item);
  if (!endIso) return false;
  return getTodayIso(now) > endIso;
}

export function isItemCompleted(item: SubscriptionItem): boolean {
  if (item.status === 'completed') return true;
  if (!isInstallmentCycle(item.cycle)) return false;
  if (
    typeof item.totalInstallments === 'number' &&
    item.totalInstallments > 0 &&
    typeof item.paidInstallments === 'number' &&
    item.paidInstallments >= item.totalInstallments
  ) {
    return true;
  }
  return false;
}

export function getEffectiveStatus(
  item: SubscriptionItem,
  now: Date = new Date()
): SubscriptionStatus {
  if (item.status === 'paused') return 'paused';
  if (isItemExpired(item, now)) return 'expired';
  if (isItemCompleted(item)) return 'completed';
  return 'active';
}

export function isItemActive(item: SubscriptionItem, now: Date = new Date()): boolean {
  return getEffectiveStatus(item, now) === 'active';
}

export function getPrepaidDaysRemaining(item: SubscriptionItem, now: Date = new Date()): number {
  const endIso = getEffectiveEndDate(item);
  if (!endIso) return 0;
  return daysBetweenIso(getTodayIso(now), endIso);
}

export function getPrepaidDurationMonths(item: SubscriptionItem): number {
  if (item.prepaidDurationMonths && item.prepaidDurationMonths > 0) {
    return item.prepaidDurationMonths;
  }
  const startIso = getEffectiveStartDate(item);
  const endIso = getEffectiveEndDate(item);
  if (!endIso) return 1;
  const totalDays = Math.max(1, daysBetweenIso(startIso, endIso));
  return Math.max(1, Number((totalDays / 30.4375).toFixed(2)));
}

// ============================================================================
// Reactive Installment Calculator Sync Helpers
// ============================================================================

export function syncInstallmentOnMonthlyChange(
  monthlyStr: string,
  totalInstStr: string,
  paidInstStr: string
): { totalDebt: string; paidDebt: string } | null {
  const monthly = parseFloat(monthlyStr.replace(/,/g, ''));
  if (!Number.isFinite(monthly) || monthly < 0) return null;
  const totalInst = Math.max(1, parseInt(totalInstStr, 10) || 1);
  const paidInst = Math.max(0, Math.min(totalInst, parseInt(paidInstStr, 10) || 0));
  return {
    totalDebt: formatNumForInput(round2(monthly * totalInst)),
    paidDebt: formatNumForInput(round2(monthly * paidInst)),
  };
}

export function syncInstallmentOnCountChange(
  monthlyStr: string,
  nextTotalStr: string,
  nextPaidStr: string
): {
  totalInst: string;
  paidInst: string;
  totalDebt?: string;
  paidDebt?: string;
} {
  const parsedTotal = parseInt(nextTotalStr, 10);
  const parsedPaid = parseInt(nextPaidStr, 10);

  let finalTotalStr = nextTotalStr;
  let finalPaidStr = nextPaidStr;

  if (Number.isFinite(parsedTotal) && parsedTotal >= 1 && Number.isFinite(parsedPaid) && parsedPaid > parsedTotal) {
    finalPaidStr = String(parsedTotal);
  }

  const monthly = parseFloat(monthlyStr.replace(/,/g, ''));
  const safeTotal = Number.isFinite(parsedTotal) && parsedTotal >= 1 ? parsedTotal : 1;
  const safePaid =
    Number.isFinite(parsedPaid) && parsedPaid >= 0 ? Math.min(safeTotal, parsedPaid) : 0;

  if (Number.isFinite(monthly) && monthly >= 0) {
    return {
      totalInst: finalTotalStr,
      paidInst: finalPaidStr,
      totalDebt: formatNumForInput(round2(monthly * safeTotal)),
      paidDebt: formatNumForInput(round2(monthly * safePaid)),
    };
  }

  return {
    totalInst: finalTotalStr,
    paidInst: finalPaidStr,
  };
}

export function syncInstallmentOnTotalAmountChange(
  totalAmtStr: string,
  totalInstStr: string,
  paidInstStr: string
): { monthlyAmount: string; paidDebt: string } | null {
  const totalAmt = parseFloat(totalAmtStr.replace(/,/g, ''));
  if (!Number.isFinite(totalAmt) || totalAmt < 0) return null;
  const totalInst = Math.max(1, parseInt(totalInstStr, 10) || 1);
  const paidInst = Math.max(0, Math.min(totalInst, parseInt(paidInstStr, 10) || 0));
  const monthly = round2(totalAmt / totalInst);
  const paid = Math.min(round2(totalAmt), round2(monthly * paidInst));
  return {
    monthlyAmount: formatNumForInput(monthly),
    paidDebt: formatNumForInput(paid),
  };
}

// ============================================================================
// Keys & Currency Helpers
// ============================================================================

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
  if (filter === 'prepaid') return item.cycle === 'prepaid';
  return true;
}

// ============================================================================
// Strict Lifecycle-Bounded Occurrences
// ============================================================================

export function getOccurrenceDayInMonth(
  item: SubscriptionItem,
  year: number,
  monthIndex0: number,
  now: Date = new Date()
): number | null {
  if (item.status === 'paused') return null;

  const daysInTargetMonth = new Date(year, monthIndex0 + 1, 0).getDate();

  // Prepaid passes NEVER repeat monthly; they appear ONLY on their endDate as an expiration marker while active.
  if (isPrepaidCycle(item.cycle)) {
    if (isItemExpired(item, now)) return null;
    const endIso = getEffectiveEndDate(item);
    if (!endIso) return null;
    const end = parseIsoDate(endIso);
    if (end.year === year && end.month0 === monthIndex0) {
      return Math.min(end.day, daysInTargetMonth);
    }
    return null;
  }

  const start = parseIsoDate(getEffectiveStartDate(item));

  // Strict boundary 1: NEVER appear in any month BEFORE startDate month
  if (compareYearMonth(year, monthIndex0, start.year, start.month0) < 0) {
    return null;
  }

  // Strict boundary 2: NEVER appear in any month AFTER endDate month
  const endIso = getEffectiveEndDate(item);
  if (endIso) {
    const end = parseIsoDate(endIso);
    if (compareYearMonth(year, monthIndex0, end.year, end.month0) > 0) {
      return null;
    }
  }

  const anchor = parseIsoDate(item.renewalDate || getEffectiveStartDate(item));
  const clampedDay = Math.min(anchor.day, daysInTargetMonth);

  // Installment plans: strictly bounded to [startDate, startDate + totalInstallments - 1]
  if (isInstallmentCycle(item.cycle)) {
    const delta = diffMonths(start.year, start.month0, year, monthIndex0);
    if (delta < 0) return null;
    if (item.totalInstallments && item.totalInstallments > 0 && delta >= item.totalInstallments) {
      return null;
    }
    return clampedDay;
  }

  // If a recurring item is marked expired/completed manually, don't project it
  if (item.status === 'expired' || item.status === 'completed') return null;

  const cycleDelta = diffMonths(anchor.year, anchor.month0, year, monthIndex0);

  if (item.cycle === 'yearly') {
    return anchor.month0 === monthIndex0 ? clampedDay : null;
  }
  if (item.cycle === 'semi_annual') {
    return ((cycleDelta % 6) + 6) % 6 === 0 ? clampedDay : null;
  }
  if (item.cycle === 'quarterly') {
    return ((cycleDelta % 3) + 3) % 3 === 0 ? clampedDay : null;
  }

  // monthly
  return clampedDay;
}

export interface MonthOccurrence {
  item: SubscriptionItem;
  year: number;
  month0: number;
  day: number;
  isPaid: boolean;
  isPrepaidExpiry: boolean;
  installmentNumber?: number;
}

export function getMonthOccurrences(
  items: SubscriptionItem[],
  paidRecords: PaidRecords,
  year: number,
  monthIndex0: number,
  filter: CycleFilter = 'all',
  appCurrency = 'SAR',
  usdToSarRate = 3.75,
  customRates?: Record<string, number>,
  now: Date = new Date()
): MonthOccurrence[] {
  const result: MonthOccurrence[] = [];
  for (const item of items) {
    if (item.status === 'paused') continue;
    if (!matchesCycleFilter(item, filter)) continue;
    const day = getOccurrenceDayInMonth(item, year, monthIndex0, now);
    if (day === null) continue;

    const isPrepaidExpiry = isPrepaidCycle(item.cycle);
    let installmentNumber: number | undefined;
    if (isInstallmentCycle(item.cycle)) {
      const start = parseIsoDate(getEffectiveStartDate(item));
      installmentNumber = diffMonths(start.year, start.month0, year, monthIndex0) + 1;
    }

    result.push({
      item,
      year,
      month0: monthIndex0,
      day,
      isPaid: isPrepaidExpiry
        ? true
        : isItemPaidInMonth(paidRecords, item.id, year, monthIndex0),
      isPrepaidExpiry,
      installmentNumber,
    });
  }
  result.sort(
    (a, b) =>
      a.day - b.day ||
      Number(a.isPrepaidExpiry) - Number(b.isPrepaidExpiry) ||
      getItemDisplayAmount(b.item, appCurrency, usdToSarRate, customRates).convertedAmount -
        getItemDisplayAmount(a.item, appCurrency, usdToSarRate, customRates).convertedAmount
  );
  return result;
}

export interface ActivePrepaidEntry {
  item: SubscriptionItem;
  startDate: string;
  endDate: string;
  daysRemaining: number;
  expiresInViewedMonth: boolean;
}

/**
 * Returns active (non-paused, non-expired) prepaid passes.
 * When viewYear & viewMonth0 are provided, returns only prepaid passes whose lifespan
 * [startDate, endDate] covers that month (strict lifecycle boundary — zero ghost past/future months).
 */
export function getActivePrepaidEntries(
  items: SubscriptionItem[],
  viewYear?: number,
  viewMonth0?: number,
  now: Date = new Date()
): ActivePrepaidEntry[] {
  const entries: ActivePrepaidEntry[] = [];
  for (const item of items) {
    if (!isPrepaidCycle(item.cycle)) continue;
    if (!isItemActive(item, now)) continue;
    const startIso = getEffectiveStartDate(item);
    const endIso = getEffectiveEndDate(item);
    if (!endIso) continue;

    const start = parseIsoDate(startIso);
    const end = parseIsoDate(endIso);

    if (typeof viewYear === 'number' && typeof viewMonth0 === 'number') {
      if (compareYearMonth(viewYear, viewMonth0, start.year, start.month0) < 0) continue;
      if (compareYearMonth(viewYear, viewMonth0, end.year, end.month0) > 0) continue;
    }

    entries.push({
      item,
      startDate: startIso,
      endDate: endIso,
      daysRemaining: Math.max(0, daysBetweenIso(getTodayIso(now), endIso)),
      expiresInViewedMonth:
        typeof viewYear === 'number' &&
        typeof viewMonth0 === 'number' &&
        end.year === viewYear &&
        end.month0 === viewMonth0,
    });
  }

  entries.sort((a, b) => a.daysRemaining - b.daysRemaining);
  return entries;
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
  weekStartsOnSunday: boolean,
  now: Date = new Date()
): CalendarCell[] {
  const tY = now.getFullYear();
  const tM = now.getMonth();
  const tD = now.getDate();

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
  customRates?: Record<string, number>,
  now: Date = new Date()
): number {
  if (!isItemActive(item, now)) return 0;
  const converted = getItemDisplayAmount(
    item,
    appCurrency,
    usdToSarRate,
    customRates
  ).convertedAmount;
  if (item.cycle === 'yearly') return converted / 12;
  if (item.cycle === 'semi_annual') return converted / 6;
  if (item.cycle === 'quarterly') return converted / 3;
  if (isPrepaidCycle(item.cycle)) {
    return converted / getPrepaidDurationMonths(item);
  }
  return converted;
}

export interface HeroMetrics {
  remainingAmount: number;
  totalMonthAmount: number;
  paidAmount: number;
  paidCount: number;
  totalCount: number;
}

/**
 * Calculates the monthly recurring/installment bill totals due in a viewed month.
 * Prepaid passes are STRICTLY excluded because they were already paid upfront in full.
 */
export function calculateHeroMetrics(
  occurrences: MonthOccurrence[],
  appCurrency = 'SAR',
  usdToSarRate = 3.75,
  customRates?: Record<string, number>
): HeroMetrics {
  let totalMonthAmount = 0;
  let paidAmount = 0;
  let paidCount = 0;
  let billableCount = 0;

  for (const occ of occurrences) {
    if (occ.isPrepaidExpiry || isPrepaidCycle(occ.item.cycle)) continue;
    const val = getItemDisplayAmount(
      occ.item,
      appCurrency,
      usdToSarRate,
      customRates
    ).convertedAmount;
    totalMonthAmount += val;
    billableCount += 1;
    if (occ.isPaid) {
      paidAmount += val;
      paidCount += 1;
    }
  }

  return {
    remainingAmount: Math.max(0, round2(totalMonthAmount - paidAmount)),
    totalMonthAmount: round2(totalMonthAmount),
    paidAmount: round2(paidAmount),
    paidCount,
    totalCount: billableCount,
  };
}

export type UpcomingBucket = 'upcoming' | 'overdue' | 'paid';

export interface UpcomingEntry {
  item: SubscriptionItem;
  nextYear: number;
  nextMonth0: number;
  nextDay: number;
  daysUntil: number;
  isPaid: boolean;
  isOverdue: boolean;
  bucket: UpcomingBucket;
  installmentNumber?: number;
}

/**
 * Returns month-anchored bill entries strictly for (viewYear, viewMonth0).
 * - NEVER jumps a card's date to next month/year while viewing (viewYear, viewMonth0).
 * - Excludes prepaid passes (which are paid upfront and shown in their own reference section).
 * - For sortBy === 'date':
 *     1. Upcoming (unpaid, daysUntil >= 0) sorted nearest date first
 *     2. Overdue (unpaid, daysUntil < 0) sorted chronologically by day
 *     3. Paid cleanly at the bottom sorted by day
 */
export function getUpcomingEntries(
  items: SubscriptionItem[],
  paidRecords: PaidRecords,
  filter: CycleFilter,
  viewYear: number,
  viewMonth0: number,
  sortBy: UpcomingSortBy = 'date',
  hidePaid = false,
  appCurrency = 'SAR',
  usdToSarRate = 3.75,
  customRates?: Record<string, number>,
  categoryNameMap?: Map<string, string>,
  now: Date = new Date()
): UpcomingEntry[] {
  if (filter === 'prepaid') return [];

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const entries: UpcomingEntry[] = [];

  for (const item of items) {
    if (item.status === 'paused') continue;
    if (isPrepaidCycle(item.cycle)) continue;
    if (!matchesCycleFilter(item, filter)) continue;

    const occDay = getOccurrenceDayInMonth(item, viewYear, viewMonth0, now);
    if (occDay === null) continue;

    const isPaid = isItemPaidInMonth(paidRecords, item.id, viewYear, viewMonth0);
    if (hidePaid && isPaid) continue;

    const dt = new Date(viewYear, viewMonth0, occDay).getTime();
    const daysUntil = Math.round((dt - todayStart) / 86400000);
    const isOverdue = !isPaid && daysUntil < 0;
    const bucket: UpcomingBucket = isPaid ? 'paid' : isOverdue ? 'overdue' : 'upcoming';

    let installmentNumber: number | undefined;
    if (isInstallmentCycle(item.cycle)) {
      const start = parseIsoDate(getEffectiveStartDate(item));
      installmentNumber = diffMonths(start.year, start.month0, viewYear, viewMonth0) + 1;
    }

    entries.push({
      item,
      nextYear: viewYear,
      nextMonth0: viewMonth0,
      nextDay: occDay,
      daysUntil,
      isPaid,
      isOverdue,
      bucket,
      installmentNumber,
    });
  }

  const cycleRank: Record<BillingCycle, number> = {
    monthly: 0,
    quarterly: 1,
    semi_annual: 2,
    yearly: 3,
    installment: 4,
    prepaid: 5,
  };

  const bucketRank: Record<UpcomingBucket, number> = {
    upcoming: 0,
    overdue: 1,
    paid: 2,
  };

  entries.sort((a, b) => {
    if (sortBy === 'amount_desc') {
      const diff =
        getItemDisplayAmount(b.item, appCurrency, usdToSarRate, customRates).convertedAmount -
        getItemDisplayAmount(a.item, appCurrency, usdToSarRate, customRates).convertedAmount;
      if (diff !== 0) return diff;
      return a.nextDay - b.nextDay;
    }
    if (sortBy === 'amount_asc') {
      const diff =
        getItemDisplayAmount(a.item, appCurrency, usdToSarRate, customRates).convertedAmount -
        getItemDisplayAmount(b.item, appCurrency, usdToSarRate, customRates).convertedAmount;
      if (diff !== 0) return diff;
      return a.nextDay - b.nextDay;
    }
    if (sortBy === 'name_asc') {
      const cmp = a.item.name.localeCompare(b.item.name, undefined, {
        sensitivity: 'base',
      });
      if (cmp !== 0) return cmp;
      return a.nextDay - b.nextDay;
    }
    if (sortBy === 'category') {
      const catA = categoryNameMap?.get(a.item.categoryId) || a.item.categoryId;
      const catB = categoryNameMap?.get(b.item.categoryId) || b.item.categoryId;
      const cmp = catA.localeCompare(catB, undefined, { sensitivity: 'base' });
      if (cmp !== 0) return cmp;
      return a.nextDay - b.nextDay;
    }
    if (sortBy === 'cycle') {
      const diff = (cycleRank[a.item.cycle] ?? 9) - (cycleRank[b.item.cycle] ?? 9);
      if (diff !== 0) return diff;
      return a.nextDay - b.nextDay;
    }

    // Default 'date' sort: Upcoming (nearest first) -> Overdue (chronological) -> Paid (chronological)
    const bDiff = bucketRank[a.bucket] - bucketRank[b.bucket];
    if (bDiff !== 0) return bDiff;
    if (a.bucket === 'upcoming') {
      return a.daysUntil - b.daysUntil || a.nextDay - b.nextDay;
    }
    return a.nextDay - b.nextDay;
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
  multiMonthAmortizedSum: number;
  prepaidAmortizedMonthly: number;
  prepaidTotalPaid: number;
  prepaidCount: number;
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
  customRates?: Record<string, number>,
  now: Date = new Date()
): InsightsData {
  let monthlyPlansSum = 0;
  let quarterlyAmortizedSum = 0;
  let semiAnnualAmortizedSum = 0;
  let yearlyTotal = 0;
  let yearlyCount = 0;
  let prepaidTotalPaid = 0;
  let prepaidAmortizedMonthly = 0;
  let prepaidCount = 0;
  let debtTotalAmount = 0;
  let debtPaidAmount = 0;
  let debtCount = 0;
  let monthlyDebtsSum = 0;

  const activeItems = items.filter((it) => isItemActive(it, now));

  for (const item of activeItems) {
    const convertedAmt = getItemDisplayAmount(
      item,
      appCurrency,
      usdToSarRate,
      customRates
    ).convertedAmount;

    if (item.cycle === 'monthly') {
      monthlyPlansSum += convertedAmt;
    } else if (item.cycle === 'quarterly') {
      quarterlyAmortizedSum += convertedAmt / 3;
      yearlyTotal += convertedAmt * 4;
      yearlyCount += 1;
    } else if (item.cycle === 'semi_annual') {
      semiAnnualAmortizedSum += convertedAmt / 6;
      yearlyTotal += convertedAmt * 2;
      yearlyCount += 1;
    } else if (item.cycle === 'yearly') {
      yearlyTotal += convertedAmt;
      yearlyCount += 1;
    } else if (isPrepaidCycle(item.cycle)) {
      prepaidTotalPaid += convertedAmt;
      prepaidAmortizedMonthly += convertedAmt / getPrepaidDurationMonths(item);
      prepaidCount += 1;
    } else if (isInstallmentCycle(item.cycle)) {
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

  const pureYearlyAmortized = activeItems
    .filter((it) => it.cycle === 'yearly')
    .reduce(
      (s, it) =>
        s +
        getItemDisplayAmount(it, appCurrency, usdToSarRate, customRates).convertedAmount / 12,
      0
    );

  const multiMonthAmortizedSum =
    quarterlyAmortizedSum + semiAnnualAmortizedSum + pureYearlyAmortized;
  const yearlyAmortizedSum = multiMonthAmortizedSum + prepaidAmortizedMonthly;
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
    (s, it) => s + calculateMonthlyEquivalent(it, appCurrency, usdToSarRate, customRates, now),
    0
  );
  const categoryBreakdown: CategoryBreakdownEntry[] = categories
    .map((cat) => {
      const catItems = activeItems.filter((it) => it.categoryId === cat.id);
      const monthlyTotal = catItems.reduce(
        (s, it) => s + calculateMonthlyEquivalent(it, appCurrency, usdToSarRate, customRates, now),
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
      monthlyEquivalent: calculateMonthlyEquivalent(
        item,
        appCurrency,
        usdToSarRate,
        customRates,
        now
      ),
      displayAmount: getItemDisplayAmount(item, appCurrency, usdToSarRate, customRates)
        .convertedAmount,
    }))
    .sort((a, b) => b.monthlyEquivalent - a.monthlyEquivalent)
    .slice(0, 3);

  // 6-month rhythm strictly respecting [startDate, endDate] boundaries (zero ghost past months!)
  const rhythm: MonthlyRhythmPoint[] = [];
  for (let offset = 5; offset >= 0; offset--) {
    const d = new Date(refYear, refMonth0 - offset, 1);
    const y = d.getFullYear();
    const m0 = d.getMonth();

    let monthlyPart = 0;
    let yearlyPart = 0;
    let debtPart = 0;

    for (const item of items) {
      if (item.status === 'paused') continue;
      if (isPrepaidCycle(item.cycle)) continue; // Prepaid was paid upfront, never recurring monthly due
      const occDay = getOccurrenceDayInMonth(item, y, m0, now);
      if (occDay === null) continue;

      const convertedAmt = getItemDisplayAmount(
        item,
        appCurrency,
        usdToSarRate,
        customRates
      ).convertedAmount;

      if (item.cycle === 'monthly') {
        monthlyPart += convertedAmt;
      } else if (
        item.cycle === 'quarterly' ||
        item.cycle === 'semi_annual' ||
        item.cycle === 'yearly'
      ) {
        yearlyPart += convertedAmt;
      } else if (isInstallmentCycle(item.cycle)) {
        debtPart += convertedAmt;
      }
    }

    rhythm.push({
      year: y,
      month0: m0,
      total: round2(monthlyPart + yearlyPart + debtPart),
      monthlyPart: round2(monthlyPart),
      yearlyPart: round2(yearlyPart),
      debtPart: round2(debtPart),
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
    multiMonthAmortizedSum,
    prepaidAmortizedMonthly,
    prepaidTotalPaid,
    prepaidCount,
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

// ============================================================================
// Payment Methods Resolution & Monthly Breakdown
// ============================================================================

export function resolveItemPaymentMethod(
  item: SubscriptionItem,
  paymentMethods: PaymentMethod[]
): PaymentMethod | undefined {
  if (item.paymentMethodId) {
    const byId = paymentMethods.find((pm) => pm.id === item.paymentMethodId);
    if (byId) return byId;
  }
  const legacy = item.paymentMethod?.trim().toLowerCase();
  if (!legacy) return undefined;
  return paymentMethods.find(
    (pm) =>
      pm.nameEn.toLowerCase() === legacy ||
      pm.nameAr.toLowerCase() === legacy
  );
}

export interface PaymentMethodDueEntry {
  method: PaymentMethod;
  /** Total billable amount due in the viewed month (converted to Base Currency) */
  totalMonthAmount: number;
  /** Paid portion in the viewed month */
  paidAmount: number;
  /** Remaining unpaid amount to load onto this card/wallet this month */
  remainingAmount: number;
  /** Number of items due in the viewed month on this payment method */
  dueCount: number;
  /** Number of unpaid items remaining this month on this payment method */
  remainingCount: number;
  /** Total active subscriptions assigned to this payment method (across all cycles) */
  activeAssignedCount: number;
}

/**
 * Calculates how much needs to be loaded onto each payment method (card/wallet)
 * in the viewed month `(refYear, refMonth0)`.
 * Clean UI Rule: returns an empty array if no active subscription has a payment method assigned.
 */
export function calculatePaymentMethodBreakdown(
  items: SubscriptionItem[],
  paymentMethods: PaymentMethod[],
  paidRecords: PaidRecords,
  refYear: number,
  refMonth0: number,
  appCurrency = 'SAR',
  usdToSarRate = 3.75,
  customRates?: Record<string, number>,
  now: Date = new Date()
): PaymentMethodDueEntry[] {
  const activeItems = items.filter((it) => isItemActive(it, now));
  const map = new Map<string, PaymentMethodDueEntry>();

  const ensureEntry = (method: PaymentMethod): PaymentMethodDueEntry => {
    const existing = map.get(method.id);
    if (existing) return existing;
    const fresh: PaymentMethodDueEntry = {
      method,
      totalMonthAmount: 0,
      paidAmount: 0,
      remainingAmount: 0,
      dueCount: 0,
      remainingCount: 0,
      activeAssignedCount: 0,
    };
    map.set(method.id, fresh);
    return fresh;
  };

  // Track every active subscription with an assigned payment method (structured or legacy)
  for (const item of activeItems) {
    const resolved = resolveItemPaymentMethod(item, paymentMethods);
    let method: PaymentMethod | undefined = resolved;
    if (!method && item.paymentMethod?.trim()) {
      const customLabel = item.paymentMethod.trim();
      method = {
        id: `legacy::${customLabel.toLowerCase()}`,
        nameAr: customLabel,
        nameEn: customLabel,
        icon: 'credit_score',
        color: 'slate',
      };
    }
    if (!method) continue;

    const entry = ensureEntry(method);
    entry.activeAssignedCount += 1;

    if (isPrepaidCycle(item.cycle)) continue;
    const occDay = getOccurrenceDayInMonth(item, refYear, refMonth0, now);
    if (occDay === null) continue;

    const amt = getItemDisplayAmount(
      item,
      appCurrency,
      usdToSarRate,
      customRates
    ).convertedAmount;
    const paid = isItemPaidInMonth(paidRecords, item.id, refYear, refMonth0);

    entry.totalMonthAmount = round2(entry.totalMonthAmount + amt);
    entry.dueCount += 1;
    if (paid) {
      entry.paidAmount = round2(entry.paidAmount + amt);
    } else {
      entry.remainingAmount = round2(entry.remainingAmount + amt);
      entry.remainingCount += 1;
    }
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      b.remainingAmount - a.remainingAmount ||
      b.totalMonthAmount - a.totalMonthAmount ||
      b.activeAssignedCount - a.activeAssignedCount
  );
}

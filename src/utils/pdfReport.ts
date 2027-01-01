import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { getCategoryTheme } from '../data/palette';
import type {
  AppSettings,
  Category,
  PaidRecords,
  PaymentMethod,
  ReportPeriod,
  SubscriptionItem,
} from '../types';
import {
  calculateInsights,
  getEffectiveEndDate,
  getEffectiveStartDate,
  getItemDisplayAmount,
  getOccurrenceDayInMonth,
  isInstallmentCycle,
  isItemActive,
  isItemPaidInMonth,
  isPrepaidCycle,
  parseIsoDate,
  resolveItemPaymentMethod,
} from './calculations';
import {
  formatFullDate,
  formatMoney,
  getCurrencySymbol,
  getCycleLabel,
  getDefaultCategoryName,
  getMonthName,
  getPaymentMethodName,
  getTranslations,
  isRtlLanguage,
} from './i18n';

export interface PdfReportOptions {
  period: ReportPeriod;
  customStart?: string;
  customEnd?: string;
}

interface ReportLine {
  item: SubscriptionItem;
  categoryName: string;
  categoryColor: string;
  dueIso: string;
  isPaid: boolean;
  isPrepaid: boolean;
  convertedAmount: number;
  originalAmount: number;
  originalCurrency: string;
  isConverted: boolean;
}

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Ensures all digits in the PDF render as crisp Western Arabic numerals (0-9). */
function ensureWesternDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function escapeHtml(s: string): string {
  return ensureWesternDigits(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const resp = await fetch('/icon-192.png');
    const blob = await resp.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function resolveReportRange(opts: PdfReportOptions): { start: Date; end: Date } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (opts.period === 'weekly') {
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 6);
    return { start: today, end };
  }
  if (opts.period === 'monthly') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    return { start, end };
  }
  if (opts.period === 'yearly') {
    const start = new Date(today.getFullYear(), 0, 1);
    const end = new Date(today.getFullYear(), 11, 31);
    return { start, end };
  }

  const sParts = (opts.customStart || toIso(today)).split('-').map(Number);
  const eParts = (opts.customEnd || toIso(today)).split('-').map(Number);
  const start = new Date(sParts[0], (sParts[1] || 1) - 1, sParts[2] || 1);
  const end = new Date(eParts[0], (eParts[1] || 1) - 1, eParts[2] || 1);
  if (end < start) return { start: end, end: start };
  return { start, end };
}

function collectReportLines(
  items: SubscriptionItem[],
  categories: Category[],
  paidRecords: PaidRecords,
  settings: AppSettings,
  start: Date,
  end: Date
): ReportLine[] {
  const activeItems = items.filter((it) => isItemActive(it));
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const lines: ReportLine[] = [];
  const tLocal = getTranslations(settings.language);

  let curY = start.getFullYear();
  let curM0 = start.getMonth();
  const endY = end.getFullYear();
  const endM0 = end.getMonth();
  let guard = 0;

  while ((curY < endY || (curY === endY && curM0 <= endM0)) && guard < 24) {
    guard++;
    for (const item of activeItems) {
      if (isPrepaidCycle(item.cycle)) continue;
      const occDay = getOccurrenceDayInMonth(item, curY, curM0);
      if (occDay === null) continue;
      const dt = new Date(curY, curM0, occDay);
      if (dt < start || dt > end) continue;

      const cat = catMap.get(item.categoryId);
      const catName = cat
        ? getDefaultCategoryName(cat.id, cat.nameAr, cat.nameEn, settings.language)
        : tLocal.pdfOther;
      const catSwatch = cat ? getCategoryTheme(cat.color).swatch : '#374151';

      const amt = getItemDisplayAmount(
        item,
        settings.currency,
        settings.usdToSarRate,
        settings.customRates
      );
      lines.push({
        item,
        categoryName: catName,
        categoryColor: catSwatch,
        dueIso: toIso(dt),
        isPaid: isItemPaidInMonth(paidRecords, item.id, curY, curM0),
        isPrepaid: false,
        convertedAmount: amt.convertedAmount,
        originalAmount: amt.originalAmount,
        originalCurrency: amt.originalCurrency,
        isConverted: amt.isConverted,
      });
    }

    curM0 += 1;
    if (curM0 > 11) {
      curM0 = 0;
      curY += 1;
    }
  }

  // Include active prepaid passes whose lifespan overlaps [start, end] once as paid reference rows
  for (const item of activeItems) {
    if (!isPrepaidCycle(item.cycle)) continue;
    const pStartIso = getEffectiveStartDate(item);
    const pEndIso = getEffectiveEndDate(item);
    if (!pEndIso) continue;
    const ps = parseIsoDate(pStartIso);
    const pe = parseIsoDate(pEndIso);
    const pStartDt = new Date(ps.year, ps.month0, ps.day);
    const pEndDt = new Date(pe.year, pe.month0, pe.day);
    if (pEndDt < start || pStartDt > end) continue;

    const cat = catMap.get(item.categoryId);
    const catName = cat
      ? getDefaultCategoryName(cat.id, cat.nameAr, cat.nameEn, settings.language)
      : tLocal.pdfOther;
    const catSwatch = cat ? getCategoryTheme(cat.color).swatch : '#374151';
    const amt = getItemDisplayAmount(
      item,
      settings.currency,
      settings.usdToSarRate,
      settings.customRates
    );
    lines.push({
      item,
      categoryName: catName,
      categoryColor: catSwatch,
      dueIso: pEndIso,
      isPaid: true,
      isPrepaid: true,
      convertedAmount: amt.convertedAmount,
      originalAmount: amt.originalAmount,
      originalCurrency: amt.originalCurrency,
      isConverted: amt.isConverted,
    });
  }

  lines.sort((a, b) => a.dueIso.localeCompare(b.dueIso) || b.convertedAmount - a.convertedAmount);
  return lines;
}

/**
 * Renders an exact A4-proportioned HTML block (794 x 1122 px at 96dpi, captured at 2x DPI).
 * Forces IBM Plex Sans Arabic + letter-spacing: 0px + explicit dir/lang attributes so
 * html2canvas preserves 100% connected Arabic ligatures, RTL alignment, and tabular Western numerals.
 */
async function renderPageToCanvas(
  htmlContent: string,
  isRtl: boolean,
  lang: string
): Promise<HTMLCanvasElement> {
  const host = document.createElement('div');
  host.className = 'rebill-pdf-root';
  host.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
  host.setAttribute('lang', lang);
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.zIndex = '-9999';
  host.style.opacity = '1';
  host.style.pointerEvents = 'none';
  host.style.width = '794px';
  host.style.minHeight = '1122px';
  host.style.background = '#FFFFFF';
  host.style.color = '#111827';
  host.style.direction = isRtl ? 'rtl' : 'ltr';
  host.style.fontFamily = isRtl
    ? '"IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif'
    : '"Plus Jakarta Sans", "IBM Plex Sans Arabic", system-ui, sans-serif';
  host.style.padding = '36px 40px 40px 40px';
  host.style.boxSizing = 'border-box';
  host.style.letterSpacing = '0px';
  host.style.fontVariantNumeric = 'tabular-nums';

  host.innerHTML = `
    <style>
      .rebill-pdf-root,
      .rebill-pdf-root * {
        box-sizing: border-box !important;
        letter-spacing: 0px !important;
        word-spacing: normal !important;
        font-variant-ligatures: normal !important;
        text-rendering: auto !important;
        font-variant-numeric: tabular-nums !important;
        font-feature-settings: "tnum" 1 !important;
      }
      .rebill-pdf-root {
        font-family: ${
          isRtl
            ? '"IBM Plex Sans Arabic", "Plus Jakarta Sans", system-ui, sans-serif'
            : '"Plus Jakarta Sans", "IBM Plex Sans Arabic", system-ui, sans-serif'
        } !important;
      }
    </style>
    ${htmlContent}
  `;

  document.body.appendChild(host);
  try {
    if (document.fonts) {
      await Promise.allSettled([
        document.fonts.load('400 14px "IBM Plex Sans Arabic"'),
        document.fonts.load('500 14px "IBM Plex Sans Arabic"'),
        document.fonts.load('600 14px "IBM Plex Sans Arabic"'),
        document.fonts.load('700 22px "IBM Plex Sans Arabic"'),
        document.fonts.load('600 14px "Plus Jakarta Sans"'),
        document.fonts.load('700 22px "Plus Jakarta Sans"'),
      ]);
      await document.fonts.ready;
    }
    return await html2canvas(host, {
      scale: 2,
      width: 794,
      windowWidth: 794,
      backgroundColor: '#FFFFFF',
      useCORS: true,
      logging: false,
    });
  } finally {
    document.body.removeChild(host);
  }
}

export async function generateAndSharePdfReport(
  items: SubscriptionItem[],
  categories: Category[],
  paidRecords: PaidRecords,
  settings: AppSettings,
  options: PdfReportOptions,
  paymentMethods: PaymentMethod[] = []
): Promise<void> {
  const t = getTranslations(settings.language);
  const isRtl = isRtlLanguage(settings.language);
  const alignStart = isRtl ? 'right' : 'left';
  const alignEnd = isRtl ? 'left' : 'right';

  const { start, end } = resolveReportRange(options);
  const lines = collectReportLines(items, categories, paidRecords, settings, start, end);

  const billableLines = lines.filter((l) => !l.isPrepaid);
  const totalSpend = billableLines.reduce((sum, l) => sum + l.convertedAmount, 0);
  const paidLines = billableLines.filter((l) => l.isPaid);
  const paidSpend = paidLines.reduce((sum, l) => sum + l.convertedAmount, 0);
  const remainingSpend = Math.max(0, totalSpend - paidSpend);
  const paidPct =
    totalSpend > 0 ? Math.min(100, Math.round((paidSpend / totalSpend) * 100)) : 0;
  const activeCount = items.filter((it) => isItemActive(it)).length;

  const now = new Date();
  const insights = calculateInsights(
    items,
    now.getFullYear(),
    now.getMonth(),
    settings.currency,
    settings.usdToSarRate,
    categories,
    settings.customRates
  );

  // Category breakdown for the report period (using harmonized semantic colors)
  const catTotals = new Map<
    string,
    { name: string; color: string; total: number; count: number }
  >();
  for (const line of billableLines) {
    const prev = catTotals.get(line.categoryName) || {
      name: line.categoryName,
      color: line.categoryColor,
      total: 0,
      count: 0,
    };
    prev.total += line.convertedAmount;
    prev.count += 1;
    catTotals.set(line.categoryName, prev);
  }
  const catBreakdown = Array.from(catTotals.values()).sort((a, b) => b.total - a.total);

  const periodLabel =
    options.period === 'weekly'
      ? t.periodWeekly
      : options.period === 'monthly'
      ? `${getMonthName(start.getMonth(), settings.language)} ${start.getFullYear()}`
      : options.period === 'yearly'
      ? `${t.periodYearly} ${start.getFullYear()}`
      : t.periodCustom;

  const rangeText = `${formatFullDate(toIso(start), settings.language)} — ${formatFullDate(
    toIso(end),
    settings.language
  )}`;
  const generatedDate = formatFullDate(toIso(now), settings.language);
  const currencyDisplay = `${settings.currency} (${getCurrencySymbol(
    settings.currency,
    settings.language
  )})`;
  const money = (v: number) =>
    ensureWesternDigits(formatMoney(v, settings.currency, settings.language));
  const logoUrl = await loadLogoDataUrl();

  // --- SECTION 1: Executive Header + Metadata Strip ---
  const buildHeaderHtml = (compact: boolean) => `
    <div style="margin-bottom:${compact ? '18px' : '20px'};">
      <table style="width:100%;border-collapse:collapse;">
        <tr>
          <td style="vertical-align:middle;text-align:${alignStart};">
            <table style="border-collapse:collapse;">
              <tr>
                ${
                  logoUrl
                    ? `<td style="vertical-align:middle;padding-${alignEnd}:12px;">
                        <img src="${logoUrl}" width="${compact ? '32' : '42'}" height="${
                        compact ? '32' : '42'
                      }" style="display:block;border-radius:10px;border:1px solid #E5E7EB;" />
                      </td>`
                    : ''
                }
                <td style="vertical-align:middle;">
                  <div style="font-size:${compact ? '17px' : '22px'};font-weight:700;color:#111827;line-height:1.25;">
                    <bdi>Rebill</bdi>
                  </div>
                  <div style="font-size:12px;font-weight:500;color:#4B5563;margin-top:2px;line-height:1.35;">
                    ${escapeHtml(t.pdfStatementSubtitle)}
                  </div>
                </td>
              </tr>
            </table>
          </td>
          <td style="vertical-align:middle;text-align:${alignEnd};white-space:nowrap;">
            <span style="display:inline-block;padding:6px 14px;border-radius:999px;background:#ECFDF5;color:#047857;border:1px solid #A7F3D0;font-size:12px;font-weight:700;">
              ${escapeHtml(periodLabel)}
            </span>
          </td>
        </tr>
      </table>

      ${
        compact
          ? `<div style="height:1px;background:#E5E7EB;margin-top:12px;"></div>`
          : `
            <table style="width:100%;border-collapse:separate;border-spacing:0;margin-top:16px;background:#F6F7F8;border:1px solid #E5E7EB;border-radius:14px;">
              <tr>
                <td style="width:46%;padding:11px 14px;text-align:${alignStart};border-${alignEnd}:1px solid #E5E7EB;vertical-align:top;">
                  <div style="font-size:10.5px;font-weight:600;color:#6B7280;line-height:1.3;">
                    ${escapeHtml(t.reportRangeLabel)}
                  </div>
                  <div style="font-size:12px;font-weight:700;color:#111827;margin-top:3px;line-height:1.4;">
                    ${escapeHtml(rangeText)}
                  </div>
                </td>
                <td style="width:24%;padding:11px 14px;text-align:${alignStart};border-${alignEnd}:1px solid #E5E7EB;vertical-align:top;">
                  <div style="font-size:10.5px;font-weight:600;color:#6B7280;line-height:1.3;">
                    ${escapeHtml(t.pdfCurrencyLabel)}
                  </div>
                  <div style="font-size:12px;font-weight:700;color:#111827;margin-top:3px;line-height:1.4;">
                    <bdi>${escapeHtml(currencyDisplay)}</bdi>
                  </div>
                </td>
                <td style="width:30%;padding:11px 14px;text-align:${alignStart};vertical-align:top;">
                  <div style="font-size:10.5px;font-weight:600;color:#6B7280;line-height:1.3;">
                    ${escapeHtml(t.pdfGenerated)}
                  </div>
                  <div style="font-size:12px;font-weight:700;color:#111827;margin-top:3px;line-height:1.4;">
                    ${escapeHtml(generatedDate)}
                  </div>
                </td>
              </tr>
            </table>
          `
      }
    </div>
  `;

  // --- SECTION 2: Executive Summary 2x2 Minimal Bento Grid ---
  const summaryGridHtml = `
    <table style="width:100%;border-collapse:separate;border-spacing:10px;margin:0 -10px 16px -10px;">
      <tr>
        <!-- Card 1: Effective Monthly Cost & Annual Forecast -->
        <td style="width:50%;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;padding:15px 16px;vertical-align:top;text-align:${alignStart};">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="font-size:11.5px;font-weight:600;color:#4B5563;text-align:${alignStart};">
                ${escapeHtml(t.trueMonthlyCost)}
              </td>
              <td style="text-align:${alignEnd};">
                <span style="display:inline-block;width:9px;height:9px;border-radius:999px;background:#10B981;"></span>
              </td>
            </tr>
          </table>
          <div style="font-size:21px;font-weight:700;color:#111827;margin-top:6px;line-height:1.25;">
            ${escapeHtml(money(insights.trueMonthlyCost))}
          </div>
          <div style="font-size:11px;color:#4B5563;margin-top:6px;padding-top:6px;border-top:1px solid #F3F4F6;">
            ${escapeHtml(t.yearlyProjection)}: <strong style="color:#111827;">${escapeHtml(
              money(insights.yearlyProjection)
            )}</strong>
          </div>
        </td>

        <!-- Card 2: Paid vs Remaining Status -->
        <td style="width:50%;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;padding:15px 16px;vertical-align:top;text-align:${alignStart};">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="font-size:11.5px;font-weight:600;color:#4B5563;text-align:${alignStart};">
                ${escapeHtml(t.thisMonthStatus)}
              </td>
              <td style="text-align:${alignEnd};white-space:nowrap;">
                <span style="display:inline-block;padding:2px 8px;border-radius:999px;background:#ECFDF5;color:#047857;font-size:10.5px;font-weight:700;">
                  ${paidLines.length}/${billableLines.length} · ${paidPct}%
                </span>
              </td>
            </tr>
          </table>
          <div style="height:6px;width:100%;background:#F1F3F5;border-radius:999px;overflow:hidden;margin:10px 0;">
            <div style="height:6px;width:${paidPct > 0 ? Math.max(4, paidPct) : 0}%;background:#10B981;border-radius:999px;"></div>
          </div>
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="width:50%;text-align:${alignStart};vertical-align:top;">
                <div style="font-size:10px;font-weight:600;color:#6B7280;">${escapeHtml(t.paidLabel)}</div>
                <div style="font-size:13px;font-weight:700;color:#047857;margin-top:2px;">${escapeHtml(
                  money(paidSpend)
                )}</div>
              </td>
              <td style="width:50%;text-align:${alignEnd};vertical-align:top;">
                <div style="font-size:10px;font-weight:600;color:#6B7280;">${escapeHtml(
                  t.remainingLabel
                )}</div>
                <div style="font-size:13px;font-weight:700;color:#111827;margin-top:2px;">${escapeHtml(
                  money(remainingSpend)
                )}</div>
              </td>
            </tr>
          </table>
        </td>
      </tr>

      <tr>
        <!-- Card 3: Period Total Spend -->
        <td style="width:50%;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;padding:15px 16px;vertical-align:top;text-align:${alignStart};">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="font-size:11.5px;font-weight:600;color:#4B5563;text-align:${alignStart};">
                ${escapeHtml(t.pdfTotalPeriodSpend)}
              </td>
              <td style="text-align:${alignEnd};">
                <span style="display:inline-block;width:9px;height:9px;border-radius:999px;background:#3B82F6;"></span>
              </td>
            </tr>
          </table>
          <div style="font-size:21px;font-weight:700;color:#111827;margin-top:6px;line-height:1.25;">
            ${escapeHtml(money(totalSpend))}
          </div>
          <div style="font-size:11px;color:#4B5563;margin-top:6px;padding-top:6px;border-top:1px solid #F3F4F6;">
            ${escapeHtml(t.itemsCount(activeCount))}
          </div>
        </td>

        <!-- Card 4: Prepaid & Installments Totals -->
        <td style="width:50%;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;padding:15px 16px;vertical-align:top;text-align:${alignStart};">
          <table style="width:100%;border-collapse:collapse;">
            <tr>
              <td style="font-size:11.5px;font-weight:600;color:#4B5563;text-align:${alignStart};">
                ${escapeHtml(t.pdfPrepaidAndInstallments)}
              </td>
              <td style="text-align:${alignEnd};">
                <span style="display:inline-block;width:9px;height:9px;border-radius:999px;background:#F59E0B;"></span>
              </td>
            </tr>
          </table>
          <table style="width:100%;border-collapse:collapse;margin-top:8px;">
            <tr>
              <td style="padding-bottom:6px;font-size:11px;color:#6B7280;text-align:${alignStart};">
                <span style="display:inline-block;width:6px;height:6px;border-radius:999px;background:#EF4444;margin-${alignEnd}:5px;vertical-align:middle;"></span>
                ${escapeHtml(t.paymentsProgress)}
              </td>
              <td style="padding-bottom:6px;font-size:12px;font-weight:700;color:#111827;text-align:${alignEnd};white-space:nowrap;">
                ${
                  insights.debtCount > 0
                    ? `${escapeHtml(money(insights.debtRemainingAmount))} (${insights.debtPaidPct}%)`
                    : escapeHtml(money(0))
                }
              </td>
            </tr>
            <tr>
              <td style="padding-top:6px;border-top:1px solid #F3F4F6;font-size:11px;color:#6B7280;text-align:${alignStart};">
                <span style="display:inline-block;width:6px;height:6px;border-radius:999px;background:#F59E0B;margin-${alignEnd}:5px;vertical-align:middle;"></span>
                ${escapeHtml(t.prepaidSummaryTitle)}
              </td>
              <td style="padding-top:6px;border-top:1px solid #F3F4F6;font-size:12px;font-weight:700;color:#111827;text-align:${alignEnd};white-space:nowrap;">
                ${escapeHtml(money(insights.prepaidTotalPaid))}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;

  // --- SECTION 3: Category Breakdown ---
  const catBarsHtml =
    catBreakdown.length === 0
      ? `<div style="color:#6B7280;font-size:12px;padding:6px 0;">${escapeHtml(
          t.pdfNoRenewalsInPeriod
        )}</div>`
      : catBreakdown
          .map((c, idx) => {
            const pct = totalSpend > 0 ? Math.round((c.total / totalSpend) * 100) : 0;
            return `
              <div style="margin-bottom:${idx === catBreakdown.length - 1 ? '0px' : '11px'};">
                <table style="width:100%;border-collapse:collapse;margin-bottom:5px;">
                  <tr>
                    <td style="font-size:12.5px;font-weight:600;color:#111827;text-align:${alignStart};">
                      <span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${
                        c.color
                      };margin-${alignEnd}:7px;vertical-align:middle;"></span>
                      ${escapeHtml(c.name)} <span style="color:#6B7280;font-weight:500;">(${
              c.count
            })</span>
                    </td>
                    <td style="font-size:12.5px;font-weight:700;color:#111827;text-align:${alignEnd};white-space:nowrap;">
                      ${escapeHtml(money(c.total))} <span style="color:#6B7280;font-weight:500;">· ${pct}%</span>
                    </td>
                  </tr>
                </table>
                <div style="height:6px;width:100%;background:#F1F3F5;border-radius:999px;overflow:hidden;">
                  <div style="height:6px;width:${Math.max(4, pct)}%;background:${
              c.color
            };border-radius:999px;"></div>
                </div>
              </div>
            `;
          })
          .join('');

  const categorySectionHtml = `
    <div style="background:#FFFFFF;border:1px solid #E5E7EB;border-radius:16px;padding:16px 18px;margin-bottom:20px;">
      <div style="font-size:14px;font-weight:700;color:#111827;margin-bottom:13px;text-align:${alignStart};">
        ${escapeHtml(t.categoryBreakdown)}
      </div>
      ${catBarsHtml}
    </div>
  `;

  // --- SECTION 4: Detailed Subscriptions & Installments Schedule ---
  const buildTableHtml = (chunk: ReportLine[], showTitle: boolean) => {
    const rows =
      chunk.length === 0
        ? `<tr><td colspan="6" style="padding:22px;text-align:center;color:#6B7280;font-size:12.5px;">${escapeHtml(
            t.pdfNoItemsInPeriod
          )}</td></tr>`
        : chunk
            .map((l, rowIdx) => {
              const statusText = l.isPrepaid
                ? t.pdfPrepaidStatus
                : l.isPaid
                ? t.paid
                : t.pdfPendingStatus;
              const statusBg = l.isPrepaid
                ? '#FFFBEB'
                : l.isPaid
                ? '#ECFDF5'
                : '#F3F4F6';
              const statusColor = l.isPrepaid
                ? '#9A5B04'
                : l.isPaid
                ? '#047857'
                : '#4B5563';
              const statusBorder = l.isPrepaid
                ? '#FDE68A'
                : l.isPaid
                ? '#A7F3D0'
                : '#E5E7EB';
              const dateCell = l.isPrepaid
                ? `${escapeHtml(t.pdfExpiresPrefix)}: ${escapeHtml(
                    formatFullDate(l.dueIso, settings.language)
                  )}`
                : escapeHtml(formatFullDate(l.dueIso, settings.language));
              const origTag = l.isConverted
                ? `<div style="font-size:10px;color:#6B7280;margin-top:2px;font-weight:500;">${escapeHtml(
                    formatMoney(l.originalAmount, l.originalCurrency, settings.language)
                  )}</div>`
                : '';
              const resolvedPm = resolveItemPaymentMethod(l.item, paymentMethods);
              const pmDisplay = resolvedPm
                ? getPaymentMethodName(resolvedPm, settings.language)
                : l.item.paymentMethod;
              const instMeta =
                isInstallmentCycle(l.item.cycle) &&
                l.item.totalInstallments &&
                l.item.totalInstallments > 0
                  ? `<div style="font-size:10px;color:#B91C1C;margin-top:2px;font-weight:600;">${escapeHtml(
                      t.installmentProgress(
                        l.item.paidInstallments || 0,
                        l.item.totalInstallments
                      )
                    )}</div>`
                  : pmDisplay
                  ? `<div style="font-size:10px;color:#6B7280;margin-top:2px;">${escapeHtml(
                      pmDisplay
                    )}</div>`
                  : '';
              const rowBg = rowIdx % 2 === 1 ? '#FAFAFB' : '#FFFFFF';

              return `
                <tr style="background:${rowBg};border-bottom:1px solid #F1F3F5;">
                  <td style="padding:10px 10px;font-weight:600;font-size:12px;color:#111827;line-height:1.4;word-break:break-word;vertical-align:middle;">
                    <bdi>${escapeHtml(l.item.name)}</bdi>${instMeta}
                  </td>
                  <td style="padding:10px 8px;font-size:11px;color:#4B5563;line-height:1.35;vertical-align:middle;">
                    <span style="display:inline-block;width:6px;height:6px;border-radius:999px;background:${
                      l.categoryColor
                    };margin-${alignEnd}:5px;vertical-align:middle;"></span>
                    ${escapeHtml(l.categoryName)}
                  </td>
                  <td style="padding:10px 8px;font-size:10.5px;color:#4B5563;white-space:nowrap;vertical-align:middle;">
                    <span style="display:inline-block;padding:2px 7px;border-radius:6px;background:#F1F3F5;color:#374151;font-weight:600;">
                      ${escapeHtml(getCycleLabel(l.item.cycle, settings.language))}
                    </span>
                  </td>
                  <td style="padding:10px 8px;font-size:11px;color:#4B5563;line-height:1.35;vertical-align:middle;">
                    ${dateCell}
                  </td>
                  <td style="padding:10px 8px;white-space:nowrap;vertical-align:middle;">
                    <span style="display:inline-block;padding:3px 9px;border-radius:999px;background:${statusBg};color:${statusColor};border:1px solid ${statusBorder};font-size:10.5px;font-weight:700;">
                      ${escapeHtml(statusText)}
                    </span>
                  </td>
                  <td style="padding:10px 10px;font-weight:700;font-size:12px;color:#111827;white-space:nowrap;text-align:${alignEnd};vertical-align:middle;">
                    ${escapeHtml(money(l.convertedAmount))}${origTag}
                  </td>
                </tr>
              `;
            })
            .join('');

    return `
      <div>
        ${
          showTitle
            ? `<div style="font-size:14px;font-weight:700;color:#111827;margin-bottom:10px;text-align:${alignStart};">
                ${escapeHtml(t.pdfItemizedTitle)} <span style="color:#6B7280;font-weight:600;">(${
                lines.length
              })</span>
              </div>`
            : ''
        }
        <div style="border:1px solid #E5E7EB;border-radius:16px;overflow:hidden;background:#FFFFFF;">
          <table style="width:100%;border-collapse:collapse;text-align:${alignStart};table-layout:fixed;">
            <colgroup>
              <col style="width:25%;" />
              <col style="width:18%;" />
              <col style="width:13%;" />
              <col style="width:16%;" />
              <col style="width:12%;" />
              <col style="width:16%;" />
            </colgroup>
            <thead>
              <tr style="background:#F6F7F8;border-bottom:1px solid #E5E7EB;">
                <th style="padding:10px 10px;font-size:10.5px;font-weight:700;color:#4B5563;">${escapeHtml(
                  t.pdfService
                )}</th>
                <th style="padding:10px 8px;font-size:10.5px;font-weight:700;color:#4B5563;">${escapeHtml(
                  t.category
                )}</th>
                <th style="padding:10px 8px;font-size:10.5px;font-weight:700;color:#4B5563;">${escapeHtml(
                  t.billingCycle
                )}</th>
                <th style="padding:10px 8px;font-size:10.5px;font-weight:700;color:#4B5563;">${escapeHtml(
                  t.pdfDueDate
                )}</th>
                <th style="padding:10px 8px;font-size:10.5px;font-weight:700;color:#4B5563;">${escapeHtml(
                  t.pdfStatus
                )}</th>
                <th style="padding:10px 10px;font-size:10.5px;font-weight:700;color:#4B5563;text-align:${alignEnd};">${escapeHtml(
      t.amount
    )}</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </div>
      </div>
    `;
  };

  // Clean multi-page pagination so no row ever splits across page boundaries
  const firstPageLimit = catBreakdown.length > 5 ? 5 : catBreakdown.length > 3 ? 6 : 8;
  const nextPageLimit = 16;

  const pageHtmlList: string[] = [];
  const firstChunk = lines.slice(0, firstPageLimit);
  pageHtmlList.push(
    `${buildHeaderHtml(false)}${summaryGridHtml}${categorySectionHtml}${buildTableHtml(
      firstChunk,
      true
    )}`
  );

  let cursor = firstPageLimit;
  while (cursor < lines.length) {
    const chunk = lines.slice(cursor, cursor + nextPageLimit);
    pageHtmlList.push(`${buildHeaderHtml(true)}${buildTableHtml(chunk, false)}`);
    cursor += nextPageLimit;
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  const pageWidthMm = pdf.internal.pageSize.getWidth();
  const pageHeightMm = pdf.internal.pageSize.getHeight();

  for (let i = 0; i < pageHtmlList.length; i++) {
    if (i > 0) pdf.addPage();
    const pageFooter = `
      <table style="width:100%;border-collapse:collapse;margin-top:22px;padding-top:10px;border-top:1px solid #E5E7EB;">
        <tr>
          <td style="padding-top:10px;font-size:10.5px;color:#6B7280;text-align:${alignStart};">
            <bdi>Rebill</bdi> · ${escapeHtml(t.pdfStatementSubtitle)}
          </td>
          <td style="padding-top:10px;font-size:10.5px;font-weight:600;color:#6B7280;text-align:${alignEnd};white-space:nowrap;">
            ${i + 1} / ${pageHtmlList.length}
          </td>
        </tr>
      </table>
    `;
    const canvas = await renderPageToCanvas(
      pageHtmlList[i] + pageFooter,
      isRtl,
      settings.language
    );
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    const ratio = Math.min(pageWidthMm / canvas.width, pageHeightMm / canvas.height);
    const drawW = canvas.width * ratio;
    const drawH = canvas.height * ratio;
    pdf.addImage(imgData, 'JPEG', 0, 0, drawW, drawH, undefined, 'FAST');
  }

  const fileName = `Rebill-Report-${options.period}-${toIso(now)}.pdf`;

  if (Capacitor.isNativePlatform()) {
    const dataUri = pdf.output('datauristring');
    const base64 = dataUri.split(',')[1];
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: base64,
      directory: Directory.Cache,
    });

    await Share.share({
      title: `Rebill — ${periodLabel}`,
      text: t.pdfShareText(rangeText),
      url: saved.uri,
      dialogTitle: t.pdfShareTitle,
    });
  } else {
    pdf.save(fileName);
  }
}

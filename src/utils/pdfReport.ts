import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { CATEGORY_THEME_MAP } from '../data/seed';
import type {
  AppSettings,
  Category,
  PaidRecords,
  ReportPeriod,
  SubscriptionItem,
} from '../types';
import {
  calculateInsights,
  getEffectiveEndDate,
  getEffectiveStartDate,
  getItemDisplayAmount,
  getOccurrenceDayInMonth,
  isItemActive,
  isItemPaidInMonth,
  isPrepaidCycle,
  parseIsoDate,
} from './calculations';
import {
  formatFullDate,
  formatMoney,
  getCycleLabel,
  getDefaultCategoryName,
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

function escapeHtml(s: string): string {
  return s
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
      const tLocal = getTranslations(settings.language);
      const catName = cat
        ? getDefaultCategoryName(cat.id, cat.nameAr, cat.nameEn, settings.language)
        : tLocal.pdfOther;
      const catSwatch = cat
        ? CATEGORY_THEME_MAP[cat.color]?.swatch || '#141413'
        : '#141413';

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
  const tLocal = getTranslations(settings.language);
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
    const catSwatch = cat
      ? CATEGORY_THEME_MAP[cat.color]?.swatch || '#141413'
      : '#141413';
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
 * Renders an exact A4-proportioned HTML block (794 x 1123 px at 96dpi, captured at 2x DPI)
 * using deterministic table-based layout so html2canvas NEVER suffers flex/grid overlap
 * and NEVER slices table rows across page breaks.
 */
async function renderPageToCanvas(htmlContent: string, isRtl: boolean): Promise<HTMLCanvasElement> {
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '0';
  host.style.top = '0';
  host.style.zIndex = '-9999';
  host.style.opacity = '0.01';
  host.style.pointerEvents = 'none';
  host.style.width = '794px';
  host.style.minHeight = '1122px';
  host.style.background = '#FFFFFF';
  host.style.color = '#181817';
  host.style.direction = isRtl ? 'rtl' : 'ltr';
  host.style.fontFamily = isRtl
    ? '"IBM Plex Sans Arabic", "Plus Jakarta Sans", sans-serif'
    : '"Plus Jakarta Sans", "Instrument Sans", sans-serif';
  host.style.padding = '44px 44px 48px 44px';
  host.style.boxSizing = 'border-box';
  host.style.letterSpacing = '0px';
  host.innerHTML = htmlContent;

  document.body.appendChild(host);
  try {
    if (document.fonts && document.fonts.ready) {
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
  options: PdfReportOptions
): Promise<void> {
  const t = getTranslations(settings.language);
  const isRtl = isRtlLanguage(settings.language);
  const alignStart = isRtl ? 'right' : 'left';
  const alignEnd = isRtl ? 'left' : 'right';

  const { start, end } = resolveReportRange(options);
  const lines = collectReportLines(items, categories, paidRecords, settings, start, end);

  const billableLines = lines.filter((l) => !l.isPrepaid);
  const totalSpend = billableLines.reduce((sum, l) => sum + l.convertedAmount, 0);
  const paidSpend = billableLines.filter((l) => l.isPaid).reduce((sum, l) => sum + l.convertedAmount, 0);
  const remainingSpend = Math.max(0, totalSpend - paidSpend);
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

  // Category breakdown for this period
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
      ? t.periodMonthly
      : options.period === 'yearly'
      ? t.periodYearly
      : t.periodCustom;

  const rangeText = `${formatFullDate(toIso(start), settings.language)}  —  ${formatFullDate(
    toIso(end),
    settings.language
  )}`;
  const generatedDate = formatFullDate(toIso(now), settings.language);
  const money = (v: number) => formatMoney(v, settings.currency, settings.language);
  const logoUrl = await loadLogoDataUrl();

  const headerHtml = `
    <table style="width:100%;border-collapse:collapse;border-bottom:2px solid #141413;margin-bottom:24px;">
      <tr>
        <td style="padding-bottom:16px;vertical-align:middle;text-align:${alignStart};">
          <table style="border-collapse:collapse;">
            <tr>
              ${
                logoUrl
                  ? `<td style="vertical-align:middle;padding-${alignEnd}:12px;">
                      <img src="${logoUrl}" width="44" height="44" style="display:block;border-radius:10px;" />
                    </td>`
                  : ''
              }
              <td style="vertical-align:middle;">
                <div style="font-size:22px;font-weight:700;color:#141413;line-height:1.3;">
                  Rebill — ${escapeHtml(periodLabel)}
                </div>
                <div style="font-size:12px;color:#646460;margin-top:4px;line-height:1.4;">
                  ${escapeHtml(rangeText)}
                </div>
              </td>
            </tr>
          </table>
        </td>
        <td style="padding-bottom:16px;vertical-align:middle;text-align:${alignEnd};white-space:nowrap;">
          <div style="font-size:11px;color:#646460;line-height:1.4;">
            ${escapeHtml(t.pdfGenerated)}
          </div>
          <div style="font-size:13px;font-weight:700;color:#141413;margin-top:2px;">
            ${escapeHtml(generatedDate)}
          </div>
        </td>
      </tr>
    </table>
  `;

  // 2x2 Spacious KPI Cards (zero text cramping or overlap!)
  const kpiHtml = `
    <table style="width:100%;border-collapse:separate;border-spacing:12px;margin:0 -12px 18px -12px;">
      <tr>
        <td style="width:50%;background:#C6ECC2;color:#132B12;padding:16px 18px;border-radius:16px;vertical-align:top;">
          <div style="font-size:12px;font-weight:600;opacity:0.85;line-height:1.4;">
            ${escapeHtml(t.pdfTotalPeriodSpend)}
          </div>
          <div style="font-size:22px;font-weight:700;margin-top:6px;line-height:1.3;">
            ${escapeHtml(money(totalSpend))}
          </div>
          <div style="font-size:11px;opacity:0.8;margin-top:4px;">
            ${escapeHtml(t.itemsCount(activeCount))}
          </div>
        </td>
        <td style="width:50%;background:#CBE3FF;color:#102845;padding:16px 18px;border-radius:16px;vertical-align:top;">
          <div style="font-size:12px;font-weight:600;opacity:0.85;line-height:1.4;">
            ${escapeHtml(t.paidLabel)} / ${escapeHtml(t.remainingLabel)}
          </div>
          <div style="font-size:20px;font-weight:700;margin-top:6px;line-height:1.3;">
            ${escapeHtml(money(paidSpend))}
          </div>
          <div style="font-size:11px;opacity:0.85;margin-top:4px;">
            ${escapeHtml(t.remainingLabel)}: ${escapeHtml(money(remainingSpend))}
          </div>
        </td>
      </tr>
      <tr>
        <td style="width:50%;background:#FFF0A8;color:#362B04;padding:16px 18px;border-radius:16px;vertical-align:top;">
          <div style="font-size:12px;font-weight:600;opacity:0.85;line-height:1.4;">
            ${escapeHtml(t.trueMonthlyCost)}
          </div>
          <div style="font-size:20px;font-weight:700;margin-top:6px;line-height:1.3;">
            ${escapeHtml(money(insights.trueMonthlyCost))}
          </div>
          <div style="font-size:11px;opacity:0.8;margin-top:4px;">
            ${escapeHtml(t.yearlyProjection)}: ${escapeHtml(money(insights.yearlyProjection))}
          </div>
        </td>
        <td style="width:50%;background:#FCD7C2;color:#3D1C0B;padding:16px 18px;border-radius:16px;vertical-align:top;">
          <div style="font-size:12px;font-weight:600;opacity:0.85;line-height:1.4;">
            ${escapeHtml(t.paymentsProgress)}
          </div>
          <div style="font-size:20px;font-weight:700;margin-top:6px;line-height:1.3;">
            ${
              insights.debtCount > 0
                ? `${escapeHtml(money(insights.debtRemainingAmount, ))} · ${insights.debtPaidPct}%`
                : '0'
            }
          </div>
          <div style="font-size:11px;opacity:0.85;margin-top:4px;">
            ${
              insights.debtCount > 0
                ? `${escapeHtml(t.leftLabel)} · ${escapeHtml(t.paidPctLabel(insights.debtPaidPct))}`
                : escapeHtml(t.noPaymentsYet)
            }
          </div>
        </td>
      </tr>
    </table>
  `;

  const catBarsHtml =
    catBreakdown.length === 0
      ? `<div style="color:#646460;font-size:12px;padding:6px 0;">${escapeHtml(
          t.pdfNoRenewalsInPeriod
        )}</div>`
      : catBreakdown
          .map((c) => {
            const pct = totalSpend > 0 ? Math.round((c.total / totalSpend) * 100) : 0;
            return `
              <div style="margin-bottom:12px;">
                <table style="width:100%;border-collapse:collapse;margin-bottom:5px;">
                  <tr>
                    <td style="font-size:13px;font-weight:600;color:#181817;text-align:${alignStart};">
                      ${escapeHtml(c.name)} (${c.count})
                    </td>
                    <td style="font-size:13px;font-weight:700;color:#181817;text-align:${alignEnd};white-space:nowrap;">
                      ${escapeHtml(money(c.total))} · ${pct}%
                    </td>
                  </tr>
                </table>
                <div style="height:8px;width:100%;background:#EBEBE7;border-radius:999px;overflow:hidden;">
                  <div style="height:8px;width:${Math.max(4, pct)}%;background:#141413;border-radius:999px;"></div>
                </div>
              </div>
            `;
          })
          .join('');

  const categorySectionHtml = `
    <div style="background:#F7F7F5;border:1px solid #E2E2DC;border-radius:16px;padding:18px 20px;margin-bottom:24px;">
      <div style="font-size:15px;font-weight:700;color:#141413;margin-bottom:14px;">
        ${escapeHtml(t.categoryBreakdown)}
      </div>
      ${catBarsHtml}
    </div>
  `;

  const buildTableHtml = (chunk: ReportLine[], showTitle: boolean) => {
    const rows =
      chunk.length === 0
        ? `<tr><td colspan="6" style="padding:20px;text-align:center;color:#646460;font-size:13px;">${escapeHtml(
            t.pdfNoItemsInPeriod
          )}</td></tr>`
        : chunk
            .map((l) => {
              const statusText = l.isPrepaid
                ? t.pdfPrepaidStatus
                : l.isPaid
                ? t.paid
                : t.pdfUpcomingStatus;
              const statusBg = l.isPrepaid
                ? '#FFF0A8'
                : l.isPaid
                ? '#C6ECC2'
                : '#F2F2EF';
              const statusColor = l.isPrepaid
                ? '#362B04'
                : l.isPaid
                ? '#132B12'
                : '#5F5E5D';
              const dateCell = l.isPrepaid
                ? `${escapeHtml(t.pdfExpiresPrefix)}: ${escapeHtml(
                    formatFullDate(l.dueIso, settings.language)
                  )}`
                : escapeHtml(formatFullDate(l.dueIso, settings.language));
              const origTag = l.isConverted
                ? `<div style="font-size:10px;color:#646460;margin-top:2px;">${escapeHtml(
                    formatMoney(l.originalAmount, l.originalCurrency, settings.language)
                  )}</div>`
                : '';
              return `
                <tr style="border-bottom:1px solid #E2E2DC;">
                  <td style="padding:11px 8px;font-weight:600;font-size:12px;color:#181817;line-height:1.4;word-break:break-word;">
                    ${escapeHtml(l.item.name)}
                  </td>
                  <td style="padding:11px 8px;font-size:11px;color:#5F5E5D;line-height:1.4;">
                    ${escapeHtml(l.categoryName)}
                  </td>
                  <td style="padding:11px 8px;font-size:11px;color:#5F5E5D;white-space:nowrap;">
                    ${escapeHtml(getCycleLabel(l.item.cycle, settings.language))}
                  </td>
                  <td style="padding:11px 8px;font-size:11px;color:#5F5E5D;line-height:1.35;">
                    ${dateCell}
                  </td>
                  <td style="padding:11px 8px;white-space:nowrap;">
                    <span style="display:inline-block;padding:3px 10px;border-radius:999px;background:${statusBg};color:${statusColor};font-size:11px;font-weight:600;">
                      ${escapeHtml(statusText)}
                    </span>
                  </td>
                  <td style="padding:11px 8px;font-weight:700;font-size:12px;color:#181817;white-space:nowrap;text-align:${alignEnd};">
                    ${escapeHtml(money(l.convertedAmount))}${origTag}
                  </td>
                </tr>
              `;
            })
            .join('');

    return `
      ${
        showTitle
          ? `<div style="font-size:15px;font-weight:700;color:#141413;margin-bottom:10px;">
              ${escapeHtml(t.pdfItemizedTitle)} (${lines.length})
            </div>`
          : ''
      }
      <table style="width:100%;border-collapse:collapse;text-align:${alignStart};table-layout:fixed;">
        <colgroup>
          <col style="width:26%;" />
          <col style="width:19%;" />
          <col style="width:13%;" />
          <col style="width:16%;" />
          <col style="width:11%;" />
          <col style="width:15%;" />
        </colgroup>
        <thead>
          <tr style="background:#F2F2EF;border-bottom:1px solid #D5D5CE;">
            <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#5F5E5D;">${escapeHtml(t.pdfService)}</th>
            <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#5F5E5D;">${escapeHtml(t.category)}</th>
            <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#5F5E5D;">${escapeHtml(t.billingCycle)}</th>
            <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#5F5E5D;">${escapeHtml(t.pdfDueDate)}</th>
            <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#5F5E5D;">${escapeHtml(t.pdfStatus)}</th>
            <th style="padding:10px 8px;font-size:11px;font-weight:700;color:#5F5E5D;text-align:${alignEnd};">${escapeHtml(t.amount)}</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  };

  // Paginate cleanly: Page 1 gets Header + 2x2 KPIs + Category Breakdown + first chunk of rows;
  // Subsequent pages get compact Header + 16 rows per page so ZERO rows ever split!
  const firstPageLimit = catBreakdown.length > 4 ? 5 : 8;
  const nextPageLimit = 17;

  const pageHtmlList: string[] = [];
  const firstChunk = lines.slice(0, firstPageLimit);
  pageHtmlList.push(
    `${headerHtml}${kpiHtml}${categorySectionHtml}${buildTableHtml(firstChunk, true)}`
  );

  let cursor = firstPageLimit;
  while (cursor < lines.length) {
    const chunk = lines.slice(cursor, cursor + nextPageLimit);
    pageHtmlList.push(`${headerHtml}${buildTableHtml(chunk, false)}`);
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
      <div style="margin-top:24px;padding-top:10px;border-top:1px solid #E2E2DC;font-size:11px;color:#8A8A84;text-align:center;">
        Rebill · ${i + 1} / ${pageHtmlList.length}
      </div>
    `;
    const canvas = await renderPageToCanvas(pageHtmlList[i] + pageFooter, isRtl);
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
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

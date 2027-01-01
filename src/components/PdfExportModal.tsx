import React, { useMemo, useState } from 'react';
import type {
  AppSettings,
  Category,
  PaidRecords,
  PaymentMethod,
  ReportPeriod,
  SubscriptionItem,
} from '../types';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import { formatFullDate, getTranslations } from '../utils/i18n';
import { generateAndSharePdfReport, resolveReportRange } from '../utils/pdfReport';
import { useScrollLock } from '../utils/useScrollLock';
import { AppIcon } from './AppIcon';

interface PdfExportModalProps {
  isOpen: boolean;
  items: SubscriptionItem[];
  categories: Category[];
  paymentMethods: PaymentMethod[];
  paidRecords: PaidRecords;
  settings: AppSettings;
  onClose: () => void;
}

function toIso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const PdfExportModal: React.FC<PdfExportModalProps> = ({
  isOpen,
  items,
  categories,
  paymentMethods,
  paidRecords,
  settings,
  onClose,
}) => {
  const t = getTranslations(settings.language);
  const now = new Date();
  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [customStart, setCustomStart] = useState(
    toIso(new Date(now.getFullYear(), now.getMonth(), 1))
  );
  const [customEnd, setCustomEnd] = useState(
    toIso(new Date(now.getFullYear(), now.getMonth() + 1, 0))
  );
  const [exporting, setExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useScrollLock(isOpen);

  const rangePreview = useMemo(() => {
    const { start, end } = resolveReportRange({ period, customStart, customEnd });
    return `${formatFullDate(toIso(start), settings.language)} — ${formatFullDate(
      toIso(end),
      settings.language
    )}`;
  }, [period, customStart, customEnd, settings.language]);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    setExporting(true);
    setErrorMsg(null);
    hapticLight();
    try {
      await generateAndSharePdfReport(
        items,
        categories,
        paidRecords,
        settings,
        {
          period,
          customStart,
          customEnd,
        },
        paymentMethods
      );
      hapticSuccess();
      onClose();
    } catch {
      setErrorMsg(t.pdfExportError);
    } finally {
      setExporting(false);
    }
  };

  const periods: { id: ReportPeriod; label: string; icon: string }[] = [
    { id: 'weekly', label: t.periodWeekly, icon: 'date_range' },
    { id: 'monthly', label: t.periodMonthly, icon: 'calendar_month' },
    { id: 'yearly', label: t.periodYearly, icon: 'event_note' },
    { id: 'custom', label: t.periodCustom, icon: 'edit_calendar' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] animate-backdrop-enter overscroll-none touch-none"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain touch-pan-y no-scrollbar rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-6 shadow-2xl dark:shadow-none border border-light-outline-variant dark:border-dark-border flex flex-col gap-5 animate-sheet-enter"
      >
        <div
          className="w-10 h-1 rounded-full bg-light-outline-variant dark:bg-dark-card-high mx-auto -mt-2 sm:hidden"
          aria-hidden="true"
        />

        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark inline-flex items-center justify-center shrink-0">
              <AppIcon name="picture_as_pdf" size={20} />
            </span>
            <div>
              <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {t.exportPdfTitle}
              </h2>
              <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.exportPdfSubtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface shrink-0"
          >
            <AppIcon name="close" size={18} />
          </button>
        </header>

        {/* Period Selector Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          {periods.map((p) => {
            const active = period === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  hapticLight();
                  setPeriod(p.id);
                }}
                className={`flex items-center gap-2 px-3.5 py-3 rounded-xl border font-label text-label-md transition-all ${
                  active
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface border-light-primary dark:border-dark-on-surface shadow-sm dark:shadow-none'
                    : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border'
                }`}
              >
                <AppIcon name={p.icon} size={17} />
                <span className="truncate">{p.label}</span>
              </button>
            );
          })}
        </div>

        {/* Custom Date Range Pickers */}
        {period === 'custom' && (
          <div className="animate-popover-enter grid grid-cols-2 gap-3 p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border">
            <div>
              <label className="block font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                {t.fromDate}
              </label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border font-num text-[13px] text-light-on-surface dark:text-dark-on-surface px-2.5 py-2"
              />
            </div>
            <div>
              <label className="block font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                {t.toDate}
              </label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border font-num text-[13px] text-light-on-surface dark:text-dark-on-surface px-2.5 py-2"
              />
            </div>
          </div>
        )}

        {/* Date Range Summary Pill */}
        <div className="px-3.5 py-2.5 rounded-xl bg-blue-tint-light dark:bg-blue-tint-dark text-blue-light dark:text-blue-dark border border-blue/15 dark:border-blue-dark/20 flex items-center justify-between gap-2">
          <span className="font-label text-[12px]">{t.reportRangeLabel}</span>
          <span className="font-label text-[12px] font-bold tabular-nums">{rangePreview}</span>
        </div>

        {items.length === 0 && (
          <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant text-center px-2">
            {t.emptyPdfHint}
          </p>
        )}

        {errorMsg && (
          <p className="font-label text-[12px] text-coral-light dark:text-coral-dark text-center">
            {errorMsg}
          </p>
        )}

        <button
          type="button"
          disabled={exporting}
          onClick={handleGenerate}
          className="w-full rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface py-4 px-6 font-label text-label-lg shadow-md dark:shadow-none inline-flex items-center justify-center gap-2 transition-transform active:scale-95 disabled:opacity-60"
        >
          <AppIcon name={exporting ? 'hourglass_top' : 'ios_share'} size={19} />
          <span>{exporting ? t.generatingPdf : t.exportPdfCta}</span>
        </button>
      </div>
    </div>
  );
};

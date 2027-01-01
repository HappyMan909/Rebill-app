import React, { useMemo, useState } from 'react';
import {
  CURRENCIES,
  getCrossRate,
  searchCurrencies,
} from '../data/currencies';
import type { ExchangeRatesSource, Language, SubscriptionItem } from '../types';
import { fetchLiveExchangeRates } from '../utils/exchangeRates';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import { formatFullDate, getTranslations } from '../utils/i18n';
import { useScrollLock } from '../utils/useScrollLock';
import { AppIcon } from './AppIcon';

interface ExchangeRatesModalProps {
  isOpen: boolean;
  baseCurrency: string;
  usdToSarRate: number;
  customRates?: Record<string, number>;
  ratesLastUpdated?: string;
  ratesSource?: ExchangeRatesSource;
  items: SubscriptionItem[];
  lang: Language;
  onApplyOnlineRates: (rates: Record<string, number>, updatedAt: string) => void;
  onUpdateManualRate: (foreignCode: string, unitsInBase: number) => void;
  onResetRates: () => void;
  onToast: (type: 'ok' | 'err', msg: string) => void;
  onClose: () => void;
}

const MAJOR_CODES = [
  'USD',
  'EUR',
  'GBP',
  'SAR',
  'AED',
  'KWD',
  'QAR',
  'BHD',
  'OMR',
  'EGP',
  'TRY',
  'JPY',
  'CAD',
  'AUD',
  'CHF',
  'CNY',
  'INR',
];

function formatRateForInput(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '1';
  if (rate >= 100) return String(Number(rate.toFixed(2)));
  if (rate >= 10) return String(Number(rate.toFixed(3)));
  return String(Number(rate.toFixed(4)));
}

export const ExchangeRatesModal: React.FC<ExchangeRatesModalProps> = ({
  isOpen,
  baseCurrency,
  usdToSarRate,
  customRates,
  ratesLastUpdated,
  ratesSource = 'default',
  items,
  lang,
  onApplyOnlineRates,
  onUpdateManualRate,
  onResetRates,
  onToast,
  onClose,
}) => {
  const t = getTranslations(lang);
  const [query, setQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useScrollLock(isOpen);

  const usedForeignCodes = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      const c = it.currency || baseCurrency;
      if (c && c !== baseCurrency) set.add(c);
    }
    return Array.from(set);
  }, [items, baseCurrency]);

  const filteredList = useMemo(() => {
    const list = searchCurrencies(query).filter((c) => c.code !== baseCurrency);
    if (query.trim()) return list;

    const usedSet = new Set(usedForeignCodes);
    const majorSet = new Set(MAJOR_CODES);
    const used = list.filter((c) => usedSet.has(c.code));
    const major = MAJOR_CODES.filter((code) => code !== baseCurrency && !usedSet.has(code))
      .map((code) => CURRENCIES.find((c) => c.code === code))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    const rest = list.filter((c) => !usedSet.has(c.code) && !majorSet.has(c.code));

    return [...used, ...major, ...rest];
  }, [query, baseCurrency, usedForeignCodes]);

  const hasCustomOverrides =
    ratesSource !== 'default' ||
    (customRates && Object.keys(customRates).length > 0) ||
    Math.abs(usdToSarRate - 3.75) > 0.0001;

  if (!isOpen) return null;

  const handleRefreshOnline = async () => {
    if (refreshing) return;
    hapticLight();
    setRefreshing(true);
    try {
      const res = await fetchLiveExchangeRates();
      if (res.ok && res.rates && res.updatedAt) {
        onApplyOnlineRates(res.rates, res.updatedAt);
        setDrafts({});
        hapticSuccess();
        onToast('ok', t.ratesUpdatedOnlineToast);
      } else {
        onToast('err', t.ratesOfflineFallbackToast);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const commitRate = (code: string) => {
    const raw = drafts[code];
    if (raw === undefined) return;
    const parsed = parseFloat(raw.replace(/,/g, ''));
    if (Number.isFinite(parsed) && parsed > 0) {
      onUpdateManualRate(code, parsed);
    }
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[code];
      return next;
    });
  };

  const statusText =
    ratesLastUpdated && ratesSource === 'online'
      ? t.ratesLastUpdatedLabel(formatFullDate(ratesLastUpdated.slice(0, 10), lang))
      : ratesSource === 'manual'
      ? t.ratesSourceManual
      : t.ratesSourceOffline;

  const usedSet = new Set(usedForeignCodes);
  const showSections = !query.trim() && usedForeignCodes.length > 0;
  const activeCurrencies = showSections
    ? filteredList.filter((c) => usedSet.has(c.code))
    : [];
  const otherCurrencies = showSections
    ? filteredList.filter((c) => !usedSet.has(c.code))
    : filteredList;

  const renderRateRow = (code: string, nameAr: string, nameEn: string) => {
    const crossRate = getCrossRate(code, baseCurrency, usdToSarRate, customRates);
    const displayVal = drafts[code] ?? formatRateForInput(crossRate);

    return (
      <div
        key={code}
        className="flex items-center justify-between gap-3 py-2.5 px-1"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-11 h-8 rounded-lg bg-light-surface-container dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border font-num text-[11.5px] font-bold text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center shrink-0">
            {code}
          </span>
          <div className="min-w-0">
            <p className="font-title text-[13.5px] text-light-on-surface dark:text-dark-on-surface truncate">
              {lang === 'ar' ? nameAr : nameEn}
            </p>
            <p
              dir="ltr"
              className="font-num text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
            >
              1 {code} → {baseCurrency}
            </p>
          </div>
        </div>

        <div dir="ltr" className="flex items-center gap-1.5 shrink-0">
          <input
            type="number"
            step="any"
            min="0.0001"
            inputMode="decimal"
            aria-label={`1 ${code} to ${baseCurrency}`}
            value={displayVal}
            onChange={(e) =>
              setDrafts((prev) => ({ ...prev, [code]: e.target.value }))
            }
            onBlur={() => commitRate(code)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            className="w-24 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus:border-light-primary dark:focus:border-dark-on-surface focus:ring-0 font-num text-[13px] font-semibold text-center text-light-on-surface dark:text-dark-on-surface py-1.5 px-2 tabular-nums"
          />
          <span className="font-num text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant w-8 text-start">
            {baseCurrency}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] animate-backdrop-enter overscroll-none touch-none"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="exchange-rates-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[86vh] rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-5 shadow-2xl dark:shadow-none border border-light-outline-variant dark:border-dark-border flex flex-col gap-3.5 animate-sheet-enter overscroll-contain touch-auto"
      >
        <div
          className="w-10 h-1 rounded-full bg-light-outline-variant dark:bg-dark-card-high mx-auto -mt-1 sm:hidden shrink-0"
          aria-hidden="true"
        />

        {/* Header */}
        <header className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3
              id="exchange-rates-title"
              className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface"
            >
              {t.exchangeRatesTitle}
            </h3>
            <p className="font-body text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {statusText}
            </p>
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

        {/* Action Strip: Refresh Online + Base Currency Pill + Reset */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefreshOnline}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface px-4 py-2.5 font-label text-[12.5px] font-semibold active:scale-95 transition-transform disabled:opacity-65"
          >
            <AppIcon
              name="refresh"
              size={15}
              className={refreshing ? 'animate-spin' : ''}
            />
            <span>{refreshing ? t.refreshingRates : t.refreshRatesBtn}</span>
          </button>

          {hasCustomOverrides && (
            <button
              type="button"
              onClick={() => {
                hapticLight();
                onResetRates();
                setDrafts({});
                onToast('ok', t.ratesResetToast);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border px-3.5 py-2.5 font-label text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface active:scale-95 transition-transform shrink-0"
            >
              <AppIcon name="restart_alt" size={14} />
              <span>{t.resetRatesBtn}</span>
            </button>
          )}
        </div>

        {/* Search Currencies */}
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus-within:border-light-primary dark:focus-within:border-dark-on-surface">
          <AppIcon
            name="search"
            size={17}
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchCurrencyPlaceholder}
            className="w-full bg-transparent border-none focus:ring-0 p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t.close}
              className="inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              <AppIcon name="close" size={15} />
            </button>
          )}
        </div>

        {/* Editable Rates List */}
        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar -mx-1 px-1 flex flex-col gap-3">
          {showSections && activeCurrencies.length > 0 && (
            <div className="flex flex-col">
              <span className="font-label text-[11px] font-bold text-mint-light dark:text-mint-dark px-1 mb-1">
                {t.activeCurrenciesSection}
              </span>
              <div className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant">
                {activeCurrencies.map((c) => renderRateRow(c.code, c.nameAr, c.nameEn))}
              </div>
            </div>
          )}

          <div className="flex flex-col">
            {showSections && (
              <span className="font-label text-[11px] font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant px-1 mb-1">
                {t.majorCurrenciesSection}
              </span>
            )}
            <div className="divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant">
              {otherCurrencies.map((c) => renderRateRow(c.code, c.nameAr, c.nameEn))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

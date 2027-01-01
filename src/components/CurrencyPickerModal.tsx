import React, { useMemo, useState } from 'react';
import { searchCurrencies } from '../data/currencies';
import type { Language } from '../types';
import { hapticLight } from '../utils/haptics';
import { getTranslations } from '../utils/i18n';
import { useScrollLock } from '../utils/useScrollLock';
import { AppIcon } from './AppIcon';

interface CurrencyPickerModalProps {
  isOpen: boolean;
  selectedCode: string;
  lang: Language;
  onSelect: (code: string) => void;
  onClose: () => void;
}

export const CurrencyPickerModal: React.FC<CurrencyPickerModalProps> = ({
  isOpen,
  selectedCode,
  lang,
  onSelect,
  onClose,
}) => {
  const t = getTranslations(lang);
  const [query, setQuery] = useState('');

  useScrollLock(isOpen);

  const filtered = useMemo(() => searchCurrencies(query), [query]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] animate-backdrop-enter overscroll-none touch-none"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[82vh] rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-5 shadow-2xl dark:shadow-none border border-light-outline-variant dark:border-dark-border flex flex-col gap-3.5 animate-sheet-enter overscroll-contain touch-auto"
      >
        <div
          className="w-10 h-1 rounded-full bg-light-outline-variant dark:bg-dark-card-high mx-auto -mt-1 sm:hidden"
          aria-hidden="true"
        />

        <header className="flex items-center justify-between gap-2">
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {t.currencyLabel} ({filtered.length})
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface"
          >
            <AppIcon name="close" size={18} />
          </button>
        </header>

        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus-within:border-light-primary dark:focus-within:border-dark-on-surface">
          <AppIcon
            name="search"
            size={18}
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchCurrencyPlaceholder}
            autoFocus
            className="w-full bg-transparent border-none focus:ring-0 p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              <AppIcon name="close" size={16} />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant -mx-1 px-1">
          {filtered.map((cur) => {
            const active = cur.code === selectedCode;
            return (
              <button
                key={cur.code}
                type="button"
                onClick={() => {
                  hapticLight();
                  onSelect(cur.code);
                  setQuery('');
                  onClose();
                }}
                className={`w-full flex items-center justify-between py-3 px-2.5 rounded-xl transition-colors text-start ${
                  active
                    ? 'bg-light-surface-container-low dark:bg-dark-card-low'
                    : 'hover:bg-light-surface-container-low/60 dark:hover:bg-dark-card-low/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-11 h-9 rounded-lg font-num text-[12px] font-bold inline-flex items-center justify-center shrink-0 ${
                      active
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
                        : 'bg-light-surface-container dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {cur.code}
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {lang === 'ar' ? cur.nameAr : cur.nameEn}
                    </p>
                    <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {lang === 'ar' ? cur.nameEn : cur.symbolEn} · {cur.symbolAr}
                    </p>
                  </div>
                </div>
                {active && (
                  <AppIcon
                    name="check_circle"
                    size={19}
                    className="text-light-primary dark:text-dark-on-surface"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

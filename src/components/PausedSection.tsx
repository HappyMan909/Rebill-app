import React, { useState } from 'react';
import type { Language, SubscriptionItem } from '../types';
import {
  getEffectiveEndDate,
  getEffectiveStatus,
  getItemDisplayAmount,
} from '../utils/calculations';
import { formatFullDate, formatMoney, getCycleLabel, getTranslations } from '../utils/i18n';
import { AppIcon } from './AppIcon';
import { BrandLogo } from './BrandLogo';

interface PausedSectionProps {
  items: SubscriptionItem[];
  lang: Language;
  currency: string;
  usdToSarRate: number;
  customRates?: Record<string, number>;
  onEditItem: (item: SubscriptionItem) => void;
  onResumeItem: (itemId: string) => void;
  onRenewItem?: (item: SubscriptionItem) => void;
}

export const PausedSection: React.FC<PausedSectionProps> = ({
  items,
  lang,
  currency,
  usdToSarRate,
  customRates,
  onEditItem,
  onResumeItem,
  onRenewItem,
}) => {
  const t = getTranslations(lang);
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return null;

  const hasNonPaused = items.some((it) => getEffectiveStatus(it) !== 'paused');
  const title = hasNonPaused ? t.archivedSectionTitle : t.pausedSectionTitle;

  return (
    <section className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low/80 dark:bg-dark-card-low/80 border border-light-outline-variant/60 dark:border-dark-border text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
      >
        <div className="flex items-center gap-2 min-w-0">
          <AppIcon name={hasNonPaused ? 'hourglass_top' : 'pause_circle'} size={18} />
          <span className="font-title text-body-md truncate">{title}</span>
          <span className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-card-high font-num text-[11px] font-bold tabular-nums shrink-0">
            {items.length}
          </span>
        </div>
        <AppIcon
          name="expand_more"
          size={18}
          className={`transition-transform duration-200 shrink-0 ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <div className="animate-popover-enter rounded-2xl bg-light-surface-container-lowest/85 dark:bg-dark-card/85 p-2 border border-light-outline-variant/60 dark:border-dark-border flex flex-col divide-y divide-light-outline-variant/40 dark:divide-dark-border/60">
          {items.map((item) => {
            const amountInfo = getItemDisplayAmount(item, currency, usdToSarRate, customRates);
            const effStatus = getEffectiveStatus(item);
            const endIso = getEffectiveEndDate(item);

            return (
              <div
                key={item.id}
                className="flex items-center justify-between p-2.5 gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => onEditItem(item)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-start opacity-80 hover:opacity-100 transition-opacity"
                >
                  <BrandLogo
                    name={item.name}
                    website={item.website}
                    logoMode={item.logoMode}
                    brandColor={item.brandColor}
                    brandTextColor={item.brandTextColor}
                    brandShort={item.brandShort}
                    customBadge={item.customBadge}
                    size="sm"
                    className={effStatus === 'completed' ? '' : 'grayscale-[45%]'}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-title text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {item.name}
                      </p>
                      {effStatus === 'expired' && (
                        <span className="px-1.5 py-0.5 rounded-full bg-coral/15 text-coral dark:bg-dark-coral/40 dark:text-[#FF9E9B] font-label text-[10px] font-semibold">
                          {t.expiredBadge}
                        </span>
                      )}
                      {effStatus === 'completed' && (
                        <span className="px-1.5 py-0.5 rounded-full accent-pill font-label text-[10px] font-semibold">
                          {t.completedBadge}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {getCycleLabel(item.cycle, lang)}
                      </span>
                      <span className="font-num text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatMoney(amountInfo.convertedAmount, currency, lang)}
                      </span>
                      {effStatus === 'expired' && endIso && (
                        <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          · {formatFullDate(endIso, lang)}
                        </span>
                      )}
                    </div>
                  </div>
                </button>

                {effStatus === 'paused' && (
                  <button
                    type="button"
                    onClick={() => onResumeItem(item.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full accent-pill font-label text-[11px] font-semibold shrink-0 active:scale-95 transition-transform"
                  >
                    <AppIcon name="play_arrow" size={14} />
                    <span>{t.resumeSubscription}</span>
                  </button>
                )}

                {effStatus === 'expired' && onRenewItem && (
                  <button
                    type="button"
                    onClick={() => onRenewItem(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] font-label text-[11px] font-semibold shrink-0 active:scale-95 transition-transform"
                  >
                    <AppIcon name="refresh" size={13} />
                    <span>{t.renewBtn}</span>
                  </button>
                )}

                {effStatus === 'completed' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full accent-pill font-label text-[11px] font-semibold shrink-0">
                    <AppIcon name="check_circle" size={13} />
                    <span>{t.completedBadge}</span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

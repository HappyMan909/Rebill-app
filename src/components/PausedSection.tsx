import React, { useState } from 'react';
import type { Language, SubscriptionItem } from '../types';
import { getItemDisplayAmount } from '../utils/calculations';
import { formatMoney, getCycleLabel, getTranslations } from '../utils/i18n';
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
}

export const PausedSection: React.FC<PausedSectionProps> = ({
  items,
  lang,
  currency,
  usdToSarRate,
  customRates,
  onEditItem,
  onResumeItem,
}) => {
  const t = getTranslations(lang);
  const [expanded, setExpanded] = useState(false);

  if (items.length === 0) return null;

  return (
    <section className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-light-surface-container-low/80 dark:bg-dark-card-low/80 border border-light-outline-variant/60 dark:border-dark-border text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
      >
        <div className="flex items-center gap-2">
          <AppIcon name="pause_circle" size={18} />
          <span className="font-title text-body-md">{t.pausedSectionTitle}</span>
          <span className="px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-card-high font-num text-[11px] font-bold tabular-nums">
            {items.length}
          </span>
        </div>
        <AppIcon
          name="expand_more"
          size={18}
          className={`transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <div className="animate-popover-enter rounded-2xl bg-light-surface-container-lowest/80 dark:bg-dark-card/80 p-2 border border-light-outline-variant/60 dark:border-dark-border flex flex-col divide-y divide-light-outline-variant/40 dark:divide-dark-border/60">
          {items.map((item) => {
            const amountInfo = getItemDisplayAmount(item, currency, usdToSarRate, customRates);
            return (
              <div
                key={item.id}
                className="flex items-center justify-between p-2.5 gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => onEditItem(item)}
                  className="flex items-center gap-3 min-w-0 flex-1 text-start opacity-75 hover:opacity-100 transition-opacity"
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
                    className="grayscale-[45%]"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-title text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {item.name}
                      </p>
                      {item.notes && (
                        <AppIcon
                          name="sticky_note_2"
                          size={14}
                          className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {getCycleLabel(item.cycle, lang)}
                      </span>
                      <span className="font-num text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {formatMoney(amountInfo.convertedAmount, currency, lang)}
                      </span>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onResumeItem(item.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full accent-pill font-label text-[11px] font-semibold shrink-0 active:scale-95 transition-transform"
                >
                  <AppIcon name="play_arrow" size={14} />
                  <span>{t.resumeSubscription}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

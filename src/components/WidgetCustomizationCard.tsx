import React, { useMemo, useState } from 'react';
import type {
  AppState,
  WidgetOpacityPreset,
  WidgetSettings,
  WidgetThemeStyle,
} from '../types';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import { getTranslations } from '../utils/i18n';
import {
  buildWidgetSnapshot,
  migrateWidgetSettings,
} from '../utils/widgetBridge';
import { AppIcon } from './AppIcon';

interface WidgetCustomizationCardProps {
  state: AppState;
  onUpdateWidgetSettings: (updates: Partial<WidgetSettings>) => void;
  onRefreshWidgets: () => Promise<boolean>;
  onToast: (type: 'ok' | 'err', msg: string) => void;
}

export const WidgetCustomizationCard: React.FC<WidgetCustomizationCardProps> = ({
  state,
  onUpdateWidgetSettings,
  onRefreshWidgets,
  onToast,
}) => {
  const { settings } = state;
  const t = getTranslations(settings.language);
  const widgets = migrateWidgetSettings(settings.widgets);
  const [refreshing, setRefreshing] = useState(false);

  const systemDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const previewSnapshot = useMemo(
    () => buildWidgetSnapshot(state, new Date(), systemDark),
    [state, systemDark]
  );

  const themeOptions: { id: WidgetThemeStyle; label: string }[] = [
    { id: 'follow', label: t.widgetThemeFollow },
    { id: 'light', label: t.themeLight },
    { id: 'dark', label: t.themeDark },
  ];

  const opacityOptions: { id: WidgetOpacityPreset; label: string }[] = [
    { id: 'solid', label: t.widgetOpacitySolid },
    { id: 'soft', label: t.widgetOpacitySoft },
    { id: 'translucent', label: t.widgetOpacityTranslucent },
  ];

  const previewBgAlpha =
    widgets.opacity === 'solid' ? 1 : widgets.opacity === 'soft' ? 0.9 : 0.76;

  const firstUpcoming = previewSnapshot.upcoming[0];

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Live Visual Preview */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t.widgetPreviewLabel}
          </span>
          <span className="font-num text-[10px] px-2 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t.widgetBadgeCount}
          </span>
        </div>

        <div
          className="rounded-2xl p-3.5 relative overflow-hidden"
          style={{
            background: previewSnapshot.isDark
              ? 'linear-gradient(135deg, #272B36 0%, #171920 100%)'
              : 'linear-gradient(135deg, #DCE7F5 0%, #E9E4DC 100%)',
          }}
        >
          <div
            className="rounded-[22px] p-3.5 border shadow-sm transition-all"
            style={{
              backgroundColor: previewSnapshot.palette.cardBg,
              opacity: previewBgAlpha,
              borderColor: previewSnapshot.palette.border,
              color: previewSnapshot.palette.textPrimary,
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p
                  className="text-[10px] font-semibold truncate"
                  style={{ color: previewSnapshot.palette.textSecondary }}
                >
                  {previewSnapshot.labels.remainingTitle}
                </p>
                <p className="font-num text-[19px] font-bold tabular-nums leading-tight mt-0.5">
                  {previewSnapshot.remainingFormatted}
                </p>
              </div>
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 tabular-nums"
                style={{
                  backgroundColor: previewSnapshot.palette.accentBg,
                  color: previewSnapshot.palette.accentFg,
                }}
              >
                {previewSnapshot.labels.paidOfTotalText}
              </span>
            </div>

            {/* Mini Progress Bar */}
            <div
              className="w-full h-1.5 rounded-full mt-2.5 overflow-hidden"
              style={{ backgroundColor: previewSnapshot.palette.progressTrack }}
            >
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.max(previewSnapshot.paidProgressPct, 8)}%`,
                  backgroundColor: previewSnapshot.palette.progressFill,
                }}
              />
            </div>

            {/* Sample Next Up Row or Clean Empty Notice */}
            {firstUpcoming ? (
              <div
                className="mt-2.5 pt-2.5 border-t flex items-center justify-between gap-2"
                style={{ borderColor: previewSnapshot.palette.border }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[10px] font-bold shrink-0"
                    style={{
                      backgroundColor: firstUpcoming.brandColor,
                      color: firstUpcoming.brandTextColor,
                    }}
                  >
                    {firstUpcoming.short}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold truncate">
                      {firstUpcoming.name}
                    </p>
                    <p
                      className="text-[9px] truncate"
                      style={{ color: previewSnapshot.palette.textSecondary }}
                    >
                      {firstUpcoming.dueDateFormatted}
                      {firstUpcoming.metaTag ? ` · ${firstUpcoming.metaTag}` : ''}
                    </p>
                  </div>
                </div>
                <span className="font-num text-[11px] font-bold tabular-nums shrink-0">
                  {firstUpcoming.amountFormatted}
                </span>
              </div>
            ) : (
              <p
                className="mt-2.5 pt-2 border-t text-[10px] text-center"
                style={{
                  borderColor: previewSnapshot.palette.border,
                  color: previewSnapshot.palette.textSecondary,
                }}
              >
                {previewSnapshot.labels.noUpcomingText}
              </p>
            )}
          </div>
        </div>
      </div>

      <hr className="border-light-outline-variant/50 dark:border-dark-border" />

      {/* Widget Theme Style */}
      <div className="flex flex-col gap-2">
        <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
          {t.widgetThemeStyleLabel}
        </span>
        <div className="grid grid-cols-3 p-1 rounded-full bg-light-surface-container dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border">
          {themeOptions.map((opt) => {
            const active = widgets.themeStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  hapticLight();
                  onUpdateWidgetSettings({ themeStyle: opt.id });
                }}
                className={`py-1.5 px-2 rounded-full font-label text-label-sm transition-all truncate ${
                  active
                    ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Opacity Preset */}
      <div className="flex flex-col gap-2">
        <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
          {t.widgetOpacityLabel}
        </span>
        <div className="grid grid-cols-3 p-1 rounded-full bg-light-surface-container dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border">
          {opacityOptions.map((opt) => {
            const active = widgets.opacity === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  hapticLight();
                  onUpdateWidgetSettings({ opacity: opt.id });
                }}
                className={`py-1.5 px-2 rounded-full font-label text-label-sm transition-all truncate ${
                  active
                    ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <hr className="border-light-outline-variant/50 dark:border-dark-border" />

      {/* Privacy Mode Toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-butter text-on-butter dark:bg-dark-butter dark:text-dark-on-butter inline-flex items-center justify-center shrink-0">
            <AppIcon name={widgets.privacyMode ? 'visibility_off' : 'visibility'} size={18} />
          </span>
          <div className="min-w-0">
            <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t.widgetPrivacyLabel}
            </p>
            <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.widgetPrivacyDesc}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={widgets.privacyMode}
          aria-label={t.widgetPrivacyLabel}
          onClick={() => {
            hapticLight();
            onUpdateWidgetSettings({ privacyMode: !widgets.privacyMode });
          }}
          dir="ltr"
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 ${
            widgets.privacyMode
              ? 'bg-light-primary dark:bg-[#F7F7F5]'
              : 'bg-light-outline-variant dark:bg-dark-card-high'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#141413] shadow-sm transition-transform duration-200 ${
              widgets.privacyMode ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Show/Hide Category or Payment Tags Toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-sky text-on-sky dark:bg-dark-sky dark:text-dark-on-sky inline-flex items-center justify-center shrink-0">
            <AppIcon name="sell" size={18} />
          </span>
          <div className="min-w-0">
            <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t.widgetShowTagsLabel}
            </p>
            <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.widgetShowTagsDesc}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={widgets.showMetaTags}
          aria-label={t.widgetShowTagsLabel}
          onClick={() => {
            hapticLight();
            onUpdateWidgetSettings({ showMetaTags: !widgets.showMetaTags });
          }}
          dir="ltr"
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 ${
            widgets.showMetaTags
              ? 'bg-light-primary dark:bg-[#F7F7F5]'
              : 'bg-light-outline-variant dark:bg-dark-card-high'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#141413] shadow-sm transition-transform duration-200 ${
              widgets.showMetaTags ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Refresh Widgets Now Button */}
      <button
        type="button"
        disabled={refreshing}
        onClick={async () => {
          hapticLight();
          setRefreshing(true);
          try {
            await onRefreshWidgets();
            hapticSuccess();
            onToast('ok', t.widgetRefreshedToast);
          } finally {
            setRefreshing(false);
          }
        }}
        className="w-full py-2.5 px-4 rounded-xl bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] font-label text-label-md inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.99]"
      >
        <AppIcon name="refresh" size={16} className={refreshing ? 'animate-spin' : ''} />
        <span>{t.widgetRefreshNowBtn}</span>
      </button>
    </div>
  );
};

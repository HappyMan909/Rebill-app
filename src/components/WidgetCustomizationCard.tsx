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
  type WidgetUrgencyAccent,
} from '../utils/widgetBridge';
import { AppIcon } from './AppIcon';

interface WidgetCustomizationCardProps {
  state: AppState;
  onUpdateWidgetSettings: (updates: Partial<WidgetSettings>) => void;
  onRefreshWidgets: () => Promise<boolean>;
  onToast: (type: 'ok' | 'err', msg: string) => void;
}

type PreviewWidgetId =
  | 'next_bill'
  | 'monthly_pulse'
  | 'upcoming_agenda'
  | 'categories'
  | 'installments';

function resolveUrgencyColors(
  accentKey: WidgetUrgencyAccent,
  palette: ReturnType<typeof buildWidgetSnapshot>['palette']
) {
  switch (accentKey) {
    case 'coral':
      return { bar: palette.coral, fg: palette.coralFg, tint: palette.coralTint };
    case 'blue':
      return { bar: palette.blue, fg: palette.blueFg, tint: palette.blueTint };
    case 'amber':
      return { bar: palette.amber, fg: palette.amberFg, tint: palette.amberTint };
    case 'lavender':
      return { bar: palette.lavender, fg: palette.lavenderFg, tint: palette.lavenderTint };
    default:
      return { bar: palette.mint, fg: palette.mintFg, tint: palette.mintTint };
  }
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
  const [activePreview, setActivePreview] = useState<PreviewWidgetId>('next_bill');

  const systemDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const snap = useMemo(
    () => buildWidgetSnapshot(state, new Date(), systemDark),
    [state, systemDark]
  );

  const pal = snap.palette;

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

  const previewTabs: { id: PreviewWidgetId; label: string; size: string }[] = [
    { id: 'next_bill', label: snap.labels.nextBillTitle, size: '2×2' },
    { id: 'monthly_pulse', label: snap.labels.monthlyPulseTitle, size: '2×2' },
    { id: 'upcoming_agenda', label: snap.labels.upcomingAgendaTitle, size: '4×2' },
    { id: 'categories', label: snap.labels.categoriesTitle, size: '4×2' },
    { id: 'installments', label: snap.labels.installmentsTitle, size: '4×2' },
  ];

  const previewBgAlpha =
    widgets.opacity === 'solid' ? 1 : widgets.opacity === 'soft' ? 0.9 : 0.76;

  const firstUpcoming = snap.upcoming[0];
  const top3Upcoming = snap.upcoming.slice(0, 3);
  const topCategories = snap.categories.slice(0, 4);
  const topInstallments = snap.installments.slice(0, 3);

  // Build 3x6 dot-matrix counts from top 3 categories
  const dotRows = useMemo(() => {
    const defaults = [
      { color: pal.mint, filled: 3 },
      { color: pal.amber, filled: 2 },
      { color: pal.coral, filled: 4 },
    ];
    if (topCategories.length === 0) return defaults;
    return [0, 1, 2].map((i) => {
      const cat = topCategories[i];
      if (!cat) return { color: pal.progressTrack, filled: 0 };
      const filled = Math.max(1, Math.min(6, Math.round((cat.sharePct / 100) * 6)));
      return {
        color: snap.isDark ? cat.swatchDark : cat.swatchLight,
        filled,
      };
    });
  }, [topCategories, snap.isDark, pal]);

  return (
    <div className="flex flex-col gap-4">
      {/* Live Bento Widget Preview Showcase */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t.widgetPreviewLabel}
          </span>
          <span className="font-num text-[10px] px-2 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant/60 dark:border-dark-border">
            {t.widgetBadgeCount}
          </span>
        </div>

        {/* 5-Widget Selector Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {previewTabs.map((tab) => {
            const selected = activePreview === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  hapticLight();
                  setActivePreview(tab.id);
                }}
                className={`shrink-0 px-2.5 py-1.5 rounded-full text-[11px] font-label inline-flex items-center gap-1.5 border transition-colors ${
                  selected
                    ? 'bg-light-on-surface text-white border-light-on-surface dark:bg-dark-on-surface dark:text-dark-surface dark:border-dark-on-surface'
                    : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant/60 dark:border-dark-border'
                }`}
              >
                <span className="truncate max-w-[110px]">{tab.label}</span>
                <span className="font-num text-[9px] opacity-75">{tab.size}</span>
              </button>
            );
          })}
        </div>

        {/* Wallpaper Backdrop Container */}
        <div
          className="rounded-2xl p-3.5 relative overflow-hidden border border-light-outline-variant/60 dark:border-dark-border"
          style={{
            background: snap.isDark
              ? '#000000'
              : 'linear-gradient(135deg, #EEF2F6 0%, #E5EAF0 100%)',
          }}
        >
          {/* 1. Next Bill Countdown (2x2) */}
          {activePreview === 'next_bill' && (
            <div className="max-w-[196px] mx-auto">
              <div
                className="rounded-[24px] p-4 border flex flex-col justify-between gap-3 min-h-[168px] transition-all"
                style={{
                  backgroundColor: pal.cardBg,
                  opacity: previewBgAlpha,
                  borderColor: pal.border,
                  color: pal.textPrimary,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: firstUpcoming
                          ? resolveUrgencyColors(firstUpcoming.accentKey, pal).bar
                          : pal.coral,
                      }}
                    />
                    <span
                      className="text-[11px] font-medium truncate"
                      style={{ color: pal.textSecondary }}
                    >
                      {snap.labels.nextBillTitle}
                    </span>
                  </div>
                  {firstUpcoming ? (
                    <span
                      className="w-8 h-8 rounded-[10px] inline-flex items-center justify-center shrink-0 overflow-hidden text-[11px] font-bold"
                      style={{
                        backgroundColor: firstUpcoming.brandLogoAsset
                          ? pal.cardSurface
                          : resolveUrgencyColors(firstUpcoming.accentKey, pal).tint,
                        color: resolveUrgencyColors(firstUpcoming.accentKey, pal).fg,
                      }}
                    >
                      {firstUpcoming.brandLogoAsset ? (
                        <img
                          src={`/${firstUpcoming.brandLogoAsset.replace(/^public\//, '')}`}
                          alt=""
                          className="w-5 h-5 object-contain rounded-[4px]"
                        />
                      ) : (
                        firstUpcoming.customEmoji || firstUpcoming.short
                      )}
                    </span>
                  ) : (
                    <span
                      className="w-8 h-8 rounded-[10px] inline-flex items-center justify-center shrink-0"
                      style={{ backgroundColor: pal.mintTint, color: pal.mintFg }}
                    >
                      <AppIcon name="check_circle" size={16} />
                    </span>
                  )}
                </div>

                {firstUpcoming ? (
                  <>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <p dir="auto" className="text-[13px] font-semibold truncate">
                        {firstUpcoming.name}
                      </p>
                      <p className="font-num text-[20px] font-bold tabular-nums leading-tight truncate">
                        {firstUpcoming.amountFormatted}
                      </p>
                    </div>
                    <div>
                      <span
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold tabular-nums"
                        style={{
                          backgroundColor: resolveUrgencyColors(
                            firstUpcoming.accentKey,
                            pal
                          ).tint,
                          color: resolveUrgencyColors(firstUpcoming.accentKey, pal).fg,
                        }}
                      >
                        {firstUpcoming.countdownLabel}
                      </span>
                    </div>
                  </>
                ) : (
                  <p
                    className="text-[12px] py-4 text-center"
                    style={{ color: pal.textSecondary }}
                  >
                    {snap.labels.noUpcomingText}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 2. Monthly Pulse / Spend Meter (2x2) */}
          {activePreview === 'monthly_pulse' && (
            <div className="max-w-[196px] mx-auto">
              <div
                className="rounded-[24px] p-4 border flex flex-col justify-between gap-3 min-h-[168px] transition-all"
                style={{
                  backgroundColor: pal.cardBg,
                  opacity: previewBgAlpha,
                  borderColor: pal.border,
                  color: pal.textPrimary,
                }}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: pal.mint }}
                    />
                    <span
                      className="text-[11px] font-medium truncate"
                      style={{ color: pal.textSecondary }}
                    >
                      {snap.labels.monthlyPulseTitle}
                    </span>
                  </div>
                  <span
                    className="font-num text-[10px] font-semibold tabular-nums shrink-0"
                    style={{ color: pal.mintFg }}
                  >
                    {snap.labels.paidPctBadge}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 min-w-0">
                  <p className="font-num text-[20px] font-bold tabular-nums leading-tight truncate">
                    {snap.totalMonthFormatted}
                  </p>
                  <p
                    className="font-num text-[10px] tabular-nums truncate"
                    style={{ color: pal.textSecondary }}
                  >
                    {snap.labels.remainingSummaryText}
                  </p>
                </div>

                <div
                  className="w-full h-2.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: pal.progressTrack }}
                >
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(snap.paidProgressPct, snap.paidProgressPct > 0 ? 8 : 0)}%`,
                      backgroundColor: pal.mint,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* 3. Upcoming Agenda & Timeline (4x2) */}
          {activePreview === 'upcoming_agenda' && (
            <div
              className="rounded-[24px] p-4 border grid grid-cols-12 gap-3 items-center transition-all"
              style={{
                backgroundColor: pal.cardBg,
                opacity: previewBgAlpha,
                borderColor: pal.border,
                color: pal.textPrimary,
              }}
            >
              <div
                className={`col-span-5 flex flex-col justify-between gap-1.5 min-w-0 ${
                  snap.isRtl ? 'border-l pl-2.5' : 'border-r pr-2.5'
                }`}
                style={{ borderColor: pal.border }}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: pal.blue }}
                  />
                  <span
                    className="text-[11px] font-medium truncate"
                    style={{ color: pal.textSecondary }}
                  >
                    {snap.labels.monthYearLabel}
                  </span>
                </div>
                <p className="font-num text-[32px] font-bold tabular-nums leading-none truncate">
                  {snap.totalMonthCompactNumber}
                </p>
                <p
                  className="font-num text-[10px] tabular-nums truncate"
                  style={{ color: pal.textSecondary }}
                >
                  {snap.labels.upcomingBillsSummary}
                </p>
              </div>

              <div className="col-span-7 flex flex-col gap-2 min-w-0">
                {top3Upcoming.length > 0 ? (
                  top3Upcoming.map((row) => {
                    const urg = resolveUrgencyColors(row.accentKey, pal);
                    return (
                      <div
                        key={row.id}
                        className="flex items-center justify-between gap-2 min-w-0"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-[2.5px] h-7 rounded-full shrink-0"
                            style={{ backgroundColor: urg.bar }}
                          />
                          <div className="min-w-0">
                            <p dir="auto" className="text-[11px] font-semibold truncate">
                              {row.name}
                            </p>
                            <p
                              className="font-num text-[10px] tabular-nums truncate"
                              style={{ color: pal.textSecondary }}
                            >
                              {row.amountFormatted}
                            </p>
                          </div>
                        </div>
                        <span
                          className="shrink-0 px-2 py-0.5 rounded-full text-[9px] font-semibold tabular-nums"
                          style={{
                            backgroundColor: urg.tint,
                            color: urg.fg,
                          }}
                        >
                          {row.countdownLabel}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p
                    className="text-[11px] text-center py-3"
                    style={{ color: pal.textSecondary }}
                  >
                    {snap.labels.noUpcomingText}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 4. Categories & Spending Breakdown (4x2) */}
          {activePreview === 'categories' && (
            <div
              className="rounded-[24px] p-4 border grid grid-cols-12 gap-3 items-center transition-all"
              style={{
                backgroundColor: pal.cardBg,
                opacity: previewBgAlpha,
                borderColor: pal.border,
                color: pal.textPrimary,
              }}
            >
              <div className="col-span-4 flex flex-col gap-2.5 min-w-0">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span
                    className="text-[10px] font-medium truncate"
                    style={{ color: pal.textSecondary }}
                  >
                    {snap.labels.monthlyCostShort}
                  </span>
                  <p className="font-num text-[20px] font-bold tabular-nums leading-tight truncate">
                    {snap.trueMonthlyNumber}
                  </p>
                  <span
                    className="text-[10px] font-medium truncate"
                    style={{ color: pal.textSecondary }}
                  >
                    {snap.labels.perMonthUnit}
                  </span>
                </div>

                {/* 6x3 Dot Matrix Accent */}
                <div className="grid grid-cols-6 gap-1 w-[72px]">
                  {dotRows.map((row, rIdx) =>
                    Array.from({ length: 6 }).map((_, cIdx) => (
                      <span
                        key={`${rIdx}-${cIdx}`}
                        className="w-2 h-2 rounded-full"
                        style={{
                          backgroundColor:
                            cIdx < row.filled ? row.color : pal.progressTrack,
                        }}
                      />
                    ))
                  )}
                </div>
              </div>

              <div className="col-span-8 flex flex-col min-w-0">
                {topCategories.length > 0 ? (
                  topCategories.map((cat, idx) => (
                    <div
                      key={cat.id}
                      className={`flex items-center justify-between gap-2 py-1.5 ${
                        idx > 0 ? 'border-t' : ''
                      }`}
                      style={{ borderColor: pal.divider }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: snap.isDark
                              ? cat.tintDark
                              : cat.tintLight,
                            color: snap.isDark ? cat.fgDark : cat.fgLight,
                          }}
                        >
                          <AppIcon name={cat.icon} size={13} />
                        </span>
                        <span className="text-[11px] font-semibold truncate">
                          {cat.name}
                        </span>
                      </div>
                      <span className="font-num text-[11px] font-semibold tabular-nums shrink-0">
                        {cat.amountFormatted}
                      </span>
                    </div>
                  ))
                ) : (
                  <p
                    className="text-[11px] text-center py-4"
                    style={{ color: pal.textSecondary }}
                  >
                    {snap.labels.noCategoriesText}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 5. Installments & Progress Bars (4x2) */}
          {activePreview === 'installments' && (
            <div
              className="rounded-[24px] p-4 border flex flex-col gap-3 transition-all"
              style={{
                backgroundColor: pal.cardBg,
                opacity: previewBgAlpha,
                borderColor: pal.border,
                color: pal.textPrimary,
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: pal.lavender }}
                  />
                  <span
                    className="text-[11px] font-medium truncate"
                    style={{ color: pal.textSecondary }}
                  >
                    {snap.labels.installmentsTitle}
                  </span>
                </div>
                <span
                  className="font-num text-[10px] font-medium tabular-nums shrink-0"
                  style={{ color: pal.textSecondary }}
                >
                  {snap.labels.installmentsRemainingLabel}
                </span>
              </div>

              {topInstallments.length > 0 ? (
                <div className="flex flex-col gap-2.5">
                  {topInstallments.map((plan) => (
                    <div
                      key={plan.id}
                      className="grid grid-cols-12 items-center gap-2"
                    >
                      <div className="col-span-4 flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-5 h-5 rounded-md inline-flex items-center justify-center shrink-0 overflow-hidden text-[9px] font-bold"
                          style={{
                            backgroundColor: plan.brandLogoAsset
                              ? pal.cardSurface
                              : snap.isDark
                              ? plan.tintDark
                              : plan.tintLight,
                            color: snap.isDark ? plan.fgDark : plan.fgLight,
                          }}
                        >
                          {plan.brandLogoAsset ? (
                            <img
                              src={`/${plan.brandLogoAsset.replace(/^public\//, '')}`}
                              alt=""
                              className="w-3.5 h-3.5 object-contain"
                            />
                          ) : (
                            plan.customEmoji || plan.short
                          )}
                        </span>
                        <span dir="auto" className="text-[11px] font-semibold truncate">
                          {plan.name}
                        </span>
                      </div>
                      <div
                        className="col-span-4 h-2 rounded-full overflow-hidden"
                        style={{ backgroundColor: pal.progressTrack }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.max(plan.progressPct, 6)}%`,
                            backgroundColor: snap.isDark
                              ? plan.barDark
                              : plan.barLight,
                          }}
                        />
                      </div>
                      <span className="col-span-4 font-num text-[10px] font-medium tabular-nums truncate text-end">
                        {plan.metaText}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p
                  className="text-[11px] text-center py-3"
                  style={{ color: pal.textSecondary }}
                >
                  {snap.labels.noInstallmentsText}
                </p>
              )}
            </div>
          )}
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
          <span className="w-9 h-9 rounded-xl bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark inline-flex items-center justify-center shrink-0">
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
              ? 'bg-light-primary dark:bg-dark-on-surface'
              : 'bg-light-outline-variant dark:bg-dark-card-high'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-dark-surface shadow-sm dark:shadow-none transition-transform duration-200 ${
              widgets.privacyMode ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Show/Hide Category or Payment Tags Toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark inline-flex items-center justify-center shrink-0">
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
              ? 'bg-light-primary dark:bg-dark-on-surface'
              : 'bg-light-outline-variant dark:bg-dark-card-high'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-dark-surface shadow-sm dark:shadow-none transition-transform duration-200 ${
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
        className="w-full py-2.5 px-4 rounded-xl bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface font-label text-label-md inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.99]"
      >
        <AppIcon name="refresh" size={16} className={refreshing ? 'animate-spin' : ''} />
        <span>{t.widgetRefreshNowBtn}</span>
      </button>
    </div>
  );
};

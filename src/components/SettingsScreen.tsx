import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { APP_VERSION } from '../config/release';
import { getCurrencyConfig } from '../data/currencies';
import { CATEGORY_THEME_MAP } from '../data/seed';
import type {
  AccentPreset,
  AppSettings,
  AppState,
  Category,
  CategoryColorKey,
  ExternalNotificationChannelType,
  SoundId,
  SoundSettings,
  StartTabId,
  ThemeMode,
  WidgetSettings,
} from '../types';
import { migrateSoundSettings } from '../utils/audioManager';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import {
  getDefaultCategoryName,
  getTranslations,
  isRtlLanguage,
  LANGUAGES,
} from '../utils/i18n';
import {
  checkForAppUpdate,
  type UpdateCheckResult,
} from '../utils/updateChecker';
import { migrateWidgetSettings } from '../utils/widgetBridge';
import { AppIcon } from './AppIcon';
import { CurrencyPickerModal } from './CurrencyPickerModal';
import { SoundsNotificationsCard } from './SoundsNotificationsCard';
import { WidgetCustomizationCard } from './WidgetCustomizationCard';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface SettingsScreenProps {
  state: AppState;
  settings: AppSettings;
  categories: Category[];
  itemCount: number;
  onUpdateSettings: (updates: Partial<AppSettings>) => void;
  onUpdateSoundSettings: (updates: Partial<SoundSettings>) => void;
  onUpdateExternalSound: (
    channelType: ExternalNotificationChannelType,
    soundId: SoundId
  ) => Promise<void>;
  onRestoreDefaultSounds: () => Promise<void>;
  onUpdateWidgetSettings: (updates: Partial<WidgetSettings>) => void;
  onRefreshWidgets: () => Promise<boolean>;
  onAddCategory: (cat: Omit<Category, 'id'>) => Category;
  onUpdateCategory: (catId: string, updates: Partial<Category>) => void;
  onDeleteCategory: (catId: string) => void;
  onExportBackup: () => string;
  onImportBackup: (json: string) => boolean;
  onClearAll: () => void;
  onOpenAbout: () => void;
  onOpenPdfExport: () => void;
  onUpdateAvailable: (update: UpdateCheckResult) => void;
}

type AccordionId = 'customization' | 'categories' | 'sounds' | 'widgets' | 'backup';

const COLOR_KEYS: CategoryColorKey[] = ['royal', 'butter', 'coral', 'mint', 'sky', 'peach'];
const CAT_ICONS = [
  'home',
  'directions_car',
  'fitness_center',
  'school',
  'shopping_bag',
  'cell_tower',
  'local_cafe',
  'favorite',
  'pets',
  'flight',
  'music_note',
  'work',
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  state,
  settings,
  categories,
  onUpdateSettings,
  onUpdateSoundSettings,
  onUpdateExternalSound,
  onRestoreDefaultSounds,
  onUpdateWidgetSettings,
  onRefreshWidgets,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onExportBackup,
  onImportBackup,
  onClearAll,
  onOpenAbout,
  onOpenPdfExport,
  onUpdateAvailable,
}) => {
  const t = getTranslations(settings.language);
  const isRtl = isRtlLanguage(settings.language);
  const isNative = Capacitor.isNativePlatform();
  const isAndroid = Capacitor.getPlatform() === 'android';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [rateDraft, setRateDraft] = useState(String(settings.usdToSarRate));
  const [budgetDraft, setBudgetDraft] = useState(
    settings.monthlyBudget ? String(settings.monthlyBudget) : ''
  );
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showLangDrawer, setShowLangDrawer] = useState(false);

  // All detailed sections start collapsed by default for a clean, minimal Settings screen
  const [openAccordions, setOpenAccordions] = useState<Record<AccordionId, boolean>>({
    customization: false,
    categories: false,
    sounds: false,
    widgets: false,
    backup: false,
  });

  // Simplified single-field Category editor state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState<CategoryColorKey>('sky');
  const [catIcon, setCatIcon] = useState('home');

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  useEffect(() => {
    setRateDraft(String(settings.usdToSarRate));
  }, [settings.usdToSarRate]);

  useEffect(() => {
    setBudgetDraft(settings.monthlyBudget ? String(settings.monthlyBudget) : '');
  }, [settings.monthlyBudget]);

  useEffect(() => {
    if (isNative) return;
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, [isNative]);

  const toggleAccordion = (id: AccordionId) => {
    hapticLight();
    setOpenAccordions((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const showToast = (type: 'ok' | 'err', msg: string) => {
    setFeedback({ type, msg });
    window.setTimeout(() => setFeedback(null), 3500);
  };

  const handleExport = async () => {
    const json = onExportBackup();
    const dateStamp = new Date().toISOString().slice(0, 10);
    const fileName = `rebill-backup-${dateStamp}.json`;

    try {
      if (Capacitor.isNativePlatform()) {
        const saved = await Filesystem.writeFile({
          path: fileName,
          data: json,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });

        await Share.share({
          title: t.exportJson,
          text: fileName,
          url: saved.uri,
          dialogTitle: t.exportJson,
        });
        showToast('ok', t.exportSuccess);
        return;
      }

      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      showToast('ok', t.exportSuccess);
    } catch {
      // User cancelled the native Share Sheet or filesystem write failed
    }
  };

  const handleCheckUpdates = async () => {
    if (checkingUpdate) return;
    hapticLight();
    setCheckingUpdate(true);
    try {
      const result = await checkForAppUpdate();
      if (result.status === 'update-available') {
        onUpdateAvailable(result);
      } else if (result.status === 'up-to-date') {
        showToast('ok', t.upToDateToast(result.currentVersion));
      } else if (result.status === 'unconfigured') {
        showToast('ok', t.updateCheckUnconfiguredToast);
      } else {
        showToast('err', t.updateCheckOfflineToast);
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportBackup(String(reader.result || ''));
      if (ok) showToast('ok', t.importSuccess);
      else showToast('err', t.importError);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleRateBlur = () => {
    const parsed = parseFloat(rateDraft);
    if (Number.isFinite(parsed) && parsed > 0) {
      onUpdateSettings({ usdToSarRate: Number(parsed.toFixed(4)) });
    } else {
      setRateDraft(String(settings.usdToSarRate));
    }
  };

  const handleBudgetBlur = () => {
    const trimmed = budgetDraft.trim();
    if (!trimmed) {
      onUpdateSettings({ monthlyBudget: undefined });
      return;
    }
    const parsed = parseFloat(trimmed);
    if (Number.isFinite(parsed) && parsed > 0) {
      onUpdateSettings({ monthlyBudget: Number(parsed.toFixed(2)) });
    } else {
      setBudgetDraft(settings.monthlyBudget ? String(settings.monthlyBudget) : '');
    }
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = catName.trim();
    if (!cleaned) return;
    if (editingCatId) {
      onUpdateCategory(editingCatId, {
        nameAr: cleaned,
        nameEn: cleaned,
        color: catColor,
        icon: catIcon,
      });
    } else {
      onAddCategory({
        nameAr: cleaned,
        nameEn: cleaned,
        color: catColor,
        icon: catIcon,
      });
    }
    setEditingCatId(null);
    setCatName('');
    setCatColor('sky');
    setCatIcon('home');
    hapticSuccess();
  };

  const startEditCat = (cat: Category) => {
    setEditingCatId(cat.id);
    setCatName(getDefaultCategoryName(cat.id, cat.nameAr, cat.nameEn, settings.language));
    setCatColor(cat.color);
    setCatIcon(cat.icon);
  };

  const currentCurrencyCfg = getCurrencyConfig(settings.currency);
  const currentLangObj =
    LANGUAGES.find((l) => l.code === settings.language) || LANGUAGES[0];
  const sounds = migrateSoundSettings(settings.sounds);
  const widgets = migrateWidgetSettings(settings.widgets);

  const accentPresets: { id: AccentPreset; swatch: string; label: string }[] = [
    { id: 'classic', swatch: '#C6ECC2', label: t.accentClassic },
    { id: 'ocean', swatch: '#CBE3FF', label: t.accentOcean },
    { id: 'sage', swatch: '#B9D8BA', label: t.accentSage },
    { id: 'terracotta', swatch: '#FCD7C2', label: t.accentTerracotta },
    { id: 'mono', swatch: '#141413', label: t.accentMono },
  ];

  const themeOptions: { id: ThemeMode; label: string; icon: string }[] = [
    { id: 'light', label: t.themeLight, icon: 'light_mode' },
    { id: 'dark', label: t.themeDark, icon: 'dark_mode' },
    { id: 'system', label: t.themeSystem, icon: 'contrast' },
  ];

  const startTabOptions: { id: StartTabId; label: string }[] = [
    { id: 'calendar', label: t.navCalendar },
    { id: 'categories', label: t.navCategories },
    { id: 'insights', label: t.navInsights },
  ];

  const renderAccordionCard = (
    id: AccordionId,
    icon: string,
    iconTint: string,
    title: string,
    summary: string,
    children: React.ReactNode
  ) => {
    const isOpen = openAccordions[id];
    return (
      <section className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card shadow-sm border border-light-outline-variant/60 dark:border-dark-border overflow-hidden transition-colors">
        <button
          type="button"
          onClick={() => toggleAccordion(id)}
          aria-expanded={isOpen}
          className="w-full flex items-center justify-between gap-3 p-4 text-start hover:bg-light-surface-container-low/50 dark:hover:bg-dark-card-low/50 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${iconTint}`}
            >
              <AppIcon name={icon} size={19} />
            </span>
            <div className="min-w-0">
              <p className="font-headline text-[15px] font-bold text-light-on-surface dark:text-dark-on-surface truncate">
                {title}
              </p>
              <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {summary}
              </p>
            </div>
          </div>
          <span className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <AppIcon
              name="expand_more"
              size={18}
              className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
            />
          </span>
        </button>

        {isOpen && (
          <div className="animate-popover-enter px-4 pb-4 pt-1 border-t border-light-outline-variant/50 dark:border-dark-border">
            <div className="pt-3">{children}</div>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="min-h-screen max-w-md mx-auto px-5 pt-safe-top pb-safe-nav flex flex-col gap-4">
      {/* Clean Minimal Header */}
      <header className="flex items-center justify-between">
        <h1 className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface">
          {t.settingsTitle}
        </h1>
      </header>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`animate-popover-enter rounded-xl px-4 py-3 font-label text-label-md flex items-center gap-2 ${
            feedback.type === 'ok' ? 'accent-pill' : 'bg-coral text-on-coral'
          }`}
        >
          <AppIcon name={feedback.type === 'ok' ? 'check_circle' : 'error'} size={17} />
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Quick Top Controls: Appearance, Language & Currency (Always Visible) */}
      <section className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-4 shadow-sm border border-light-outline-variant/60 dark:border-dark-border flex flex-col gap-4">
        {/* 3-Way Theme Selector */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] inline-flex items-center justify-center shrink-0">
              <AppIcon
                name={
                  settings.theme === 'dark'
                    ? 'dark_mode'
                    : settings.theme === 'light'
                    ? 'light_mode'
                    : 'contrast'
                }
                size={19}
              />
            </span>
            <span className="font-headline text-[15px] font-bold text-light-on-surface dark:text-dark-on-surface">
              {t.themeLabel}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label={t.themeLabel}
            className="grid grid-cols-3 p-1 rounded-full bg-light-surface-container dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border"
          >
            {themeOptions.map((opt) => {
              const active = settings.theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    hapticLight();
                    onUpdateSettings({ theme: opt.id });
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-full font-label text-label-sm transition-all ${
                    active
                      ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  <AppIcon name={opt.icon} size={15} />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <hr className="border-light-outline-variant/50 dark:border-dark-border" />

        {/* 10-Language Selector Row */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setShowLangDrawer((v) => !v);
            }}
            className="flex items-center justify-between gap-3 text-start"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-sky text-on-sky dark:bg-dark-sky dark:text-dark-on-sky inline-flex items-center justify-center shrink-0">
                <AppIcon name="translate" size={19} />
              </span>
              <div className="min-w-0">
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {t.languageLabel}
                </p>
                <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {currentLangObj.nativeName} · {currentLangObj.englishName}
                </p>
              </div>
            </div>
            <AppIcon
              name="expand_more"
              size={18}
              className={`text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform ${
                showLangDrawer ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showLangDrawer && (
            <div className="animate-popover-enter grid grid-cols-2 gap-2 pt-1">
              {LANGUAGES.map((l) => {
                const active = l.code === settings.language;
                return (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      hapticLight();
                      onUpdateSettings({ language: l.code });
                      setShowLangDrawer(false);
                    }}
                    className={`px-3 py-2 rounded-xl border text-start transition-all ${
                      active
                        ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] border-light-primary dark:border-[#F7F7F5]'
                        : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant/60 dark:border-dark-border'
                    }`}
                  >
                    <p className="font-headline text-[13px] font-bold truncate">{l.nativeName}</p>
                    <p
                      className={`text-[10px] truncate ${
                        active
                          ? 'opacity-80'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {l.englishName}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <hr className="border-light-outline-variant/50 dark:border-dark-border" />

        {/* Searchable 40-Currency Selector Row */}
        <button
          type="button"
          onClick={() => {
            hapticLight();
            setShowCurrencyModal(true);
          }}
          className="flex items-center justify-between gap-3 text-start"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-mint text-on-mint dark:bg-dark-mint dark:text-dark-on-mint inline-flex items-center justify-center shrink-0">
              <AppIcon name="payments" size={19} />
            </span>
            <div className="min-w-0">
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {t.currencyLabel}
              </p>
              <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {currentCurrencyCfg.code} —{' '}
                {settings.language === 'ar'
                  ? currentCurrencyCfg.nameAr
                  : currentCurrencyCfg.nameEn}
              </p>
            </div>
          </div>
          <AppIcon
            name={isRtl ? 'chevron_left' : 'chevron_right'}
            size={18}
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
          />
        </button>
      </section>

      {/* Accordion 1: Customization */}
      {renderAccordionCard(
        'customization',
        'palette',
        'bg-butter text-on-butter dark:bg-dark-butter dark:text-dark-on-butter',
        t.customizationTitle,
        t.customizationSummary,
        <div className="flex flex-col gap-4">
          {/* Accent Style Presets */}
          <div className="flex flex-col gap-2">
            <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t.accentStyleLabel}
            </span>
            <div className="grid grid-cols-5 gap-2">
              {accentPresets.map((preset) => {
                const active = (settings.accentPreset || 'classic') === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      hapticLight();
                      onUpdateSettings({ accentPreset: preset.id });
                    }}
                    className={`flex flex-col items-center gap-1.5 py-2 px-1 rounded-xl border transition-all ${
                      active
                        ? 'border-light-primary dark:border-[#F7F7F5] bg-light-surface-container-low dark:bg-dark-card-low shadow-xs'
                        : 'border-light-outline-variant/50 dark:border-dark-border'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-full border border-black/15 dark:border-white/15"
                      style={{ backgroundColor: preset.swatch }}
                    />
                    <span className="font-label text-[10px] text-light-on-surface dark:text-dark-on-surface truncate max-w-full">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <hr className="border-light-outline-variant/50 dark:border-dark-border" />

          {/* Default Start Screen */}
          <div className="flex flex-col gap-2">
            <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t.defaultStartTabLabel}
            </span>
            <div className="grid grid-cols-3 p-1 rounded-full bg-light-surface-container dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border">
              {startTabOptions.map((opt) => {
                const active = (settings.defaultTab || 'calendar') === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      hapticLight();
                      onUpdateSettings({ defaultTab: opt.id });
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

          {/* Optional Monthly Budget Target */}
          <div className="flex items-center justify-between gap-3">
            <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t.monthlyBudgetLabel}
            </span>
            <input
              type="number"
              min="0"
              step="10"
              inputMode="decimal"
              dir="ltr"
              value={budgetDraft}
              onChange={(e) => setBudgetDraft(e.target.value)}
              onBlur={handleBudgetBlur}
              placeholder={t.monthlyBudgetPlaceholder}
              className="w-24 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border font-num text-body-md text-center text-light-on-surface dark:text-dark-on-surface py-1.5 px-2 tabular-nums shrink-0"
            />
          </div>

          <hr className="border-light-outline-variant/50 dark:border-dark-border" />

          {/* Week Start Day */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-butter/70 text-on-butter dark:bg-dark-butter dark:text-dark-on-butter inline-flex items-center justify-center shrink-0">
                <AppIcon name="calendar_view_week" size={16} />
              </span>
              <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                {t.weekStartLabel}
              </span>
            </div>

            <div className="inline-flex p-1 rounded-full bg-light-surface-container dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border shrink-0">
              <button
                type="button"
                onClick={() => onUpdateSettings({ weekStartsOnSunday: true })}
                className={`px-3 py-1 rounded-full font-label text-label-sm transition-all ${
                  settings.weekStartsOnSunday
                    ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {t.sunday}
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ weekStartsOnSunday: false })}
                className={`px-3 py-1 rounded-full font-label text-label-sm transition-all ${
                  !settings.weekStartsOnSunday
                    ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {t.monday}
              </button>
            </div>
          </div>

          <hr className="border-light-outline-variant/50 dark:border-dark-border" />

          {/* Bidi-Safe Exchange Rate Row */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-peach text-on-peach dark:bg-dark-peach dark:text-dark-on-peach inline-flex items-center justify-center shrink-0">
                <AppIcon name="currency_exchange" size={16} />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {t.exchangeRateLabel}
                  </span>
                  <span
                    dir="ltr"
                    className="inline-block px-1.5 py-0.5 rounded-md bg-light-surface-container-low dark:bg-dark-card-low font-num text-[10px] font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    USD → SAR
                  </span>
                </div>
                <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.exchangeRateHint}
                </p>
              </div>
            </div>
            <input
              type="number"
              step="0.01"
              min="0.1"
              inputMode="decimal"
              dir="ltr"
              value={rateDraft}
              onChange={(e) => setRateDraft(e.target.value)}
              onBlur={handleRateBlur}
              aria-label={t.exchangeRateLabel}
              className="w-20 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border font-num text-title-md text-center text-light-on-surface dark:text-dark-on-surface py-1.5 px-2 tabular-nums shrink-0"
            />
          </div>
        </div>
      )}

      {/* Accordion 2: Manage Categories (Simplified Single Name Field + Pixel-Centered Icons) */}
      {renderAccordionCard(
        'categories',
        'grid_view',
        'bg-royal/15 text-royal dark:bg-dark-royal/40 dark:text-dark-on-royal',
        `${t.manageCategoriesLabel} (${categories.length})`,
        t.manageCategoriesSummary(categories.length),
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 text-[#141413]"
                    style={{ backgroundColor: CATEGORY_THEME_MAP[cat.color]?.swatch || '#C6ECC2' }}
                  >
                    <AppIcon name={cat.icon} size={16} />
                  </span>
                  <span className="font-label text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                    {getDefaultCategoryName(cat.id, cat.nameAr, cat.nameEn, settings.language)}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditCat(cat)}
                    className="w-8 h-8 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-card-high inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    aria-label={t.editCategoryTitle}
                  >
                    <AppIcon name="edit" size={15} />
                  </button>
                  {!cat.isDefault && (
                    <button
                      type="button"
                      onClick={() => onDeleteCategory(cat.id)}
                      className="w-8 h-8 rounded-full hover:bg-coral/15 inline-flex items-center justify-center text-coral dark:text-[#FF8A86]"
                      aria-label={t.deleteItem}
                    >
                      <AppIcon name="delete" size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Simplified Single-Field Create / Edit Category Form */}
          <form
            onSubmit={handleSaveCategory}
            className="p-3.5 rounded-xl border border-light-outline-variant/70 dark:border-dark-border flex flex-col gap-3"
          >
            <p className="font-label text-[12px] font-bold text-light-on-surface dark:text-dark-on-surface">
              {editingCatId ? t.editCategoryTitle : t.newCategoryTitle}
            </p>

            <input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder={t.categoryNamePlaceholder}
              aria-label={t.categoryNameLabel}
              className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border text-[13px] px-3.5 py-2.5 text-light-on-surface dark:text-dark-on-surface"
            />

            <div className="flex items-center justify-between gap-2 px-1">
              {COLOR_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCatColor(k)}
                  aria-label={k}
                  className={`w-7 h-7 rounded-full transition-transform shrink-0 ${
                    catColor === k
                      ? 'ring-2 ring-light-primary dark:ring-[#F7F7F5] ring-offset-2 dark:ring-offset-dark-card scale-110'
                      : 'border border-black/10 dark:border-white/10'
                  }`}
                  style={{ backgroundColor: CATEGORY_THEME_MAP[k].swatch }}
                />
              ))}
            </div>

            <div className="grid grid-cols-6 gap-2">
              {CAT_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setCatIcon(ic)}
                  className={`h-9 rounded-xl inline-flex items-center justify-center transition-colors ${
                    catIcon === ic
                      ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413]'
                      : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  <AppIcon name={ic} size={17} />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="submit"
                className="flex-1 rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] py-2.5 font-label text-[12px] font-semibold"
              >
                {editingCatId ? t.saveCategory : t.createCategory}
              </button>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatName('');
                  }}
                  className="px-3.5 py-2.5 rounded-full bg-light-surface-container dark:bg-dark-card-high font-label text-[12px]"
                >
                  {t.cancel}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Accordion 3: Sounds & Notifications */}
      {renderAccordionCard(
        'sounds',
        sounds.internalEnabled ? 'volume_up' : 'volume_off',
        'accent-pill',
        t.soundsAndNotificationsTitle,
        sounds.internalEnabled
          ? t.soundsSummaryOn(sounds.internalVolume)
          : t.soundsSummaryOff,
        <SoundsNotificationsCard
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onUpdateSoundSettings={onUpdateSoundSettings}
          onUpdateExternalSound={onUpdateExternalSound}
          onRestoreDefaultSounds={onRestoreDefaultSounds}
          onToast={showToast}
        />
      )}

      {/* Accordion 4: Android Widget Customization (visible on Android) */}
      {isAndroid &&
        renderAccordionCard(
          'widgets',
          'install_mobile',
          'bg-sky text-on-sky dark:bg-dark-sky dark:text-dark-on-sky',
          t.widgetCustomizationTitle,
          t.widgetSummary(widgets.privacyMode),
          <WidgetCustomizationCard
            state={state}
            onUpdateWidgetSettings={onUpdateWidgetSettings}
            onRefreshWidgets={onRefreshWidgets}
            onToast={showToast}
          />
        )}

      {/* Accordion 5: Reports & Backup */}
      {renderAccordionCard(
        'backup',
        'picture_as_pdf',
        'bg-peach text-on-peach dark:bg-dark-peach dark:text-dark-on-peach',
        t.dataBackup,
        t.dataBackupSummary,
        <div className="flex flex-col divide-y divide-light-outline-variant/40 dark:divide-dark-border/60 -my-1">
          {/* Export PDF Report */}
          <button
            type="button"
            onClick={() => {
              hapticLight();
              onOpenPdfExport();
            }}
            className="flex items-center justify-between py-2.5 gap-3 hover:bg-light-surface-container-low/60 dark:hover:bg-dark-card-low/60 rounded-xl px-1.5 transition-colors text-start"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-coral/15 text-coral dark:bg-dark-coral/40 dark:text-dark-on-coral inline-flex items-center justify-center shrink-0">
                <AppIcon name="picture_as_pdf" size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                  {t.exportPdfTitle}
                </p>
                <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {t.exportPdfDesc}
                </p>
              </div>
            </div>
            <AppIcon
              name={isRtl ? 'chevron_left' : 'chevron_right'}
              size={18}
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
          </button>

          {/* Save Backup */}
          <button
            type="button"
            onClick={handleExport}
            className="flex items-center justify-between py-2.5 gap-3 hover:bg-light-surface-container-low/60 dark:hover:bg-dark-card-low/60 rounded-xl px-1.5 transition-colors text-start"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-sky text-on-sky dark:bg-dark-sky dark:text-dark-on-sky inline-flex items-center justify-center shrink-0">
                <AppIcon name="download" size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                  {t.exportJson}
                </p>
                <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {t.exportJsonDesc}
                </p>
              </div>
            </div>
            <AppIcon
              name={isRtl ? 'chevron_left' : 'chevron_right'}
              size={18}
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
          </button>

          {/* Restore Backup */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-between py-2.5 gap-3 hover:bg-light-surface-container-low/60 dark:hover:bg-dark-card-low/60 rounded-xl px-1.5 transition-colors text-start"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-mint text-on-mint dark:bg-dark-mint dark:text-dark-on-mint inline-flex items-center justify-center shrink-0">
                <AppIcon name="upload" size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                  {t.importJson}
                </p>
                <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {t.importJsonDesc}
                </p>
              </div>
            </div>
            <AppIcon
              name={isRtl ? 'chevron_left' : 'chevron_right'}
              size={18}
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Replay Welcome Tour */}
          <button
            type="button"
            onClick={onOpenAbout}
            className="flex items-center justify-between py-2.5 gap-3 hover:bg-light-surface-container-low/60 dark:hover:bg-dark-card-low/60 rounded-xl px-1.5 transition-colors text-start"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-royal/15 text-royal dark:bg-dark-royal/40 dark:text-dark-on-royal inline-flex items-center justify-center shrink-0">
                <AppIcon name="auto_awesome" size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                  {t.aboutApp}
                </p>
                <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {t.aboutAppDesc}
                </p>
              </div>
            </div>
            <AppIcon
              name={isRtl ? 'chevron_left' : 'chevron_right'}
              size={18}
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
          </button>

          {/* Clear All Data / Fresh Reset */}
          <div className="flex items-center justify-between py-2.5 px-1.5 gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-peach text-on-peach dark:bg-dark-peach dark:text-dark-on-peach inline-flex items-center justify-center shrink-0">
                <AppIcon name="delete_sweep" size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-title text-body-md font-semibold text-coral dark:text-[#FF8A86]">
                  {t.clearAll}
                </p>
                <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {t.clearAllDesc}
                </p>
              </div>
            </div>
            {confirmClear ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                    hapticSuccess();
                    showToast('ok', t.clearAllSuccess);
                  }}
                  className="px-3 py-1.5 rounded-full bg-coral text-on-coral font-label text-[11px]"
                >
                  {t.confirmAction}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-2.5 py-1.5 rounded-full bg-light-surface-container dark:bg-dark-card-high font-label text-[11px]"
                >
                  {t.cancel}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="px-3 py-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-card-low border border-coral/30 dark:border-[#FF8A86]/30 font-label text-label-sm text-coral dark:text-[#FF8A86] shrink-0"
              >
                {t.deleteItem}
              </button>
            )}
          </div>
        </div>
      )}

      {/* PWA Install Card — COMPLETELY HIDDEN inside native Android Capacitor app */}
      {!isNative && (
        <section className="rounded-2xl bg-mint/65 dark:bg-dark-mint text-on-mint dark:text-dark-on-mint p-4 border border-mint dark:border-dark-on-mint/15 flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <AppIcon name="install_mobile" size={20} />
            <h3 className="font-headline text-title-md">{t.installAppTitle}</h3>
          </div>
          <p className="font-body text-body-sm opacity-90">{t.installAppDesc}</p>
          {installPrompt ? (
            <button
              type="button"
              onClick={handleInstall}
              className="self-start mt-1 px-4 py-2 rounded-full bg-on-mint text-light-on-primary dark:bg-dark-on-mint dark:text-[#111110] font-label text-label-md active:scale-95 transition-transform"
            >
              {t.installBtn}
            </button>
          ) : (
            <p className="font-label text-[11px] opacity-80">{t.iosInstallHint}</p>
          )}
        </section>
      )}

      {/* Check for Updates Card */}
      <section className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card shadow-sm border border-light-outline-variant/60 dark:border-dark-border overflow-hidden">
        <button
          type="button"
          onClick={handleCheckUpdates}
          disabled={checkingUpdate}
          className="w-full flex items-center justify-between gap-3 p-4 text-start hover:bg-light-surface-container-low/50 dark:hover:bg-dark-card-low/50 transition-colors disabled:opacity-70"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl accent-pill inline-flex items-center justify-center shrink-0">
              <AppIcon
                name="refresh"
                size={19}
                className={checkingUpdate ? 'animate-spin' : ''}
              />
            </span>
            <div className="min-w-0">
              <p className="font-headline text-[15px] font-bold text-light-on-surface dark:text-dark-on-surface truncate">
                {t.checkForUpdatesTitle}
              </p>
              <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {checkingUpdate
                  ? t.checkingUpdates
                  : t.checkForUpdatesDesc(APP_VERSION)}
              </p>
            </div>
          </div>
          <span
            dir="ltr"
            className="px-2.5 py-1 rounded-full bg-light-surface-container dark:bg-dark-card-low font-num text-[11px] font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
          >
            v{APP_VERSION}
          </span>
        </button>
      </section>

      {/* Clean App Version Footer */}
      <footer className="text-center pt-1 pb-2">
        <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {t.appVersionFooter.replace(/v\d+\.\d+(\.\d+)?/, `v${APP_VERSION}`)}
        </p>
      </footer>

      <CurrencyPickerModal
        isOpen={showCurrencyModal}
        selectedCode={settings.currency}
        lang={settings.language}
        onSelect={(code) => onUpdateSettings({ currency: code })}
        onClose={() => setShowCurrencyModal(false)}
      />
    </div>
  );
};

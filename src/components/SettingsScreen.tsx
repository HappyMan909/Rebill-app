import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { APP_VERSION } from '../config/release';
import { getCrossRate, getCurrencyConfig } from '../data/currencies';
import { CATEGORY_COLOR_KEYS, getCategoryTheme } from '../data/palette';
import { PAYMENT_METHOD_ICON_OPTIONS } from '../data/seed';
import type {
  AccentPreset,
  AppLockSettings,
  AppSettings,
  AppState,
  Category,
  CategoryColorKey,
  ExternalNotificationChannelType,
  PaymentMethod,
  SoundId,
  SoundSettings,
  StartTabId,
  ThemeMode,
  WidgetSettings,
} from '../types';
import { migrateAppLockSettings } from '../utils/appLock';
import { migrateSoundSettings } from '../utils/audioManager';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import {
  formatAmount,
  getDefaultCategoryName,
  getPaymentMethodName,
  getTranslations,
  isRtlLanguage,
  LANGUAGES,
} from '../utils/i18n';
import {
  checkForAppUpdate,
  type UpdateCheckResult,
} from '../utils/updateChecker';
import { migrateWidgetSettings } from '../utils/widgetBridge';
import {
  AppIcon,
  CATEGORY_ICON_OPTIONS,
  extractLastGrapheme,
  isKnownIconName,
} from './AppIcon';
import { AppLockSettingsCard } from './AppLockSettingsCard';
import { CurrencyPickerModal } from './CurrencyPickerModal';
import { ExchangeRatesModal } from './ExchangeRatesModal';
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
  paymentMethods: PaymentMethod[];
  itemCount: number;
  onUpdateSettings: (updates: Partial<AppSettings>) => void;
  onUpdateAppLock: (updates: Partial<AppLockSettings>) => void;
  onApplyOnlineRates: (rates: Record<string, number>, updatedAt: string) => void;
  onUpdateManualRate: (foreignCode: string, unitsInBase: number) => void;
  onResetRates: () => void;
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
  onReorderCategories: (fromIndex: number, toIndex: number) => void;
  onAddPaymentMethod: (pm: Omit<PaymentMethod, 'id'>) => PaymentMethod;
  onUpdatePaymentMethod: (pmId: string, updates: Partial<PaymentMethod>) => void;
  onDeletePaymentMethod: (pmId: string) => void;
  onExportBackup: () => string;
  onImportBackup: (json: string) => boolean;
  onClearAll: () => void;
  onOpenAbout: () => void;
  onOpenPdfExport: () => void;
  onUpdateAvailable: (update: UpdateCheckResult) => void;
}

type AccordionId =
  | 'customization'
  | 'categories'
  | 'paymentMethods'
  | 'security'
  | 'sounds'
  | 'widgets'
  | 'backup';

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  state,
  settings,
  categories,
  paymentMethods,
  onUpdateSettings,
  onUpdateAppLock,
  onApplyOnlineRates,
  onUpdateManualRate,
  onResetRates,
  onUpdateSoundSettings,
  onUpdateExternalSound,
  onRestoreDefaultSounds,
  onUpdateWidgetSettings,
  onRefreshWidgets,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onReorderCategories,
  onAddPaymentMethod,
  onUpdatePaymentMethod,
  onDeletePaymentMethod,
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
  const [budgetDraft, setBudgetDraft] = useState(
    settings.monthlyBudget ? String(settings.monthlyBudget) : ''
  );
  const [showCurrencyModal, setShowCurrencyModal] = useState(false);
  const [showRatesModal, setShowRatesModal] = useState(false);
  const [showLangDrawer, setShowLangDrawer] = useState(false);

  // All detailed sections start collapsed by default for a clean, minimal Settings screen
  const [openAccordions, setOpenAccordions] = useState<Record<AccordionId, boolean>>({
    customization: false,
    categories: false,
    paymentMethods: false,
    security: false,
    sounds: false,
    widgets: false,
    backup: false,
  });

  // Simplified single-field Category editor state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState<CategoryColorKey>('sky');
  const [catIcon, setCatIcon] = useState('home');
  const catEmojiInputRef = useRef<HTMLInputElement>(null);

  // Payment Method editor state
  const [editingPmId, setEditingPmId] = useState<string | null>(null);
  const [pmName, setPmName] = useState('');
  const [pmColor, setPmColor] = useState<CategoryColorKey>('mint');
  const [pmIcon, setPmIcon] = useState('credit_score');

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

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

  const handleSavePaymentMethod = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pmName.trim();
    if (!cleaned) return;
    if (editingPmId) {
      onUpdatePaymentMethod(editingPmId, {
        nameAr: cleaned,
        nameEn: cleaned,
        color: pmColor,
        icon: pmIcon,
        isDefault: false,
      });
    } else {
      onAddPaymentMethod({
        nameAr: cleaned,
        nameEn: cleaned,
        color: pmColor,
        icon: pmIcon,
      });
    }
    setEditingPmId(null);
    setPmName('');
    setPmColor('mint');
    setPmIcon('credit_score');
    hapticSuccess();
  };

  const startEditPm = (pm: PaymentMethod) => {
    setEditingPmId(pm.id);
    setPmName(getPaymentMethodName(pm, settings.language));
    setPmColor(pm.color);
    setPmIcon(pm.icon);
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
  const appLock = migrateAppLockSettings(settings.appLock);

  const lockDelaySummaryLabel =
    appLock.delaySeconds === 60
      ? t.lockDelay1Min
      : appLock.delaySeconds === 300
      ? t.lockDelay5Min
      : t.lockDelayImmediate;

  const samplePairCode = settings.currency === 'USD' ? 'EUR' : 'USD';
  const samplePairRate = getCrossRate(
    samplePairCode,
    settings.currency,
    settings.usdToSarRate,
    settings.customRates
  );

  const accentPresets: { id: AccentPreset; swatch: string; label: string }[] = [
    { id: 'classic', swatch: '#10B981', label: t.accentClassic },
    { id: 'ocean', swatch: '#3B82F6', label: t.accentOcean },
    { id: 'sage', swatch: '#14B8A6', label: t.accentSage },
    { id: 'terracotta', swatch: '#F97316', label: t.accentTerracotta },
    { id: 'mono', swatch: '#111827', label: t.accentMono },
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
      <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card shadow-rema-card dark:shadow-none border border-light-outline-variant dark:border-dark-border overflow-hidden transition-colors">
        <button
          type="button"
          onClick={() => toggleAccordion(id)}
          aria-expanded={isOpen}
          className="w-full flex items-center justify-between gap-3 p-4 text-start hover:bg-light-surface-container-low/60 dark:hover:bg-dark-card-low/60 press-card"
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
          <div className="animate-popover-enter px-4 pb-4 pt-1 border-t border-light-outline-variant dark:border-dark-outline-variant">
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
      <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-4 shadow-rema-card dark:shadow-none border border-light-outline-variant dark:border-dark-border flex flex-col gap-4">
        {/* 3-Way Theme Selector */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface inline-flex items-center justify-center shrink-0">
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
                  className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-full font-label text-label-sm press-scale ${
                    active
                      ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm dark:shadow-none'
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

        <hr className="border-light-outline-variant dark:border-dark-outline-variant" />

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
              <span className="w-10 h-10 rounded-xl bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark inline-flex items-center justify-center shrink-0">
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
                    className={`px-3 py-2 rounded-xl border text-start press-scale ${
                      active
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface border-light-primary dark:border-dark-on-surface'
                        : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border'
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

        <hr className="border-light-outline-variant dark:border-dark-outline-variant" />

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
            <span className="w-10 h-10 rounded-xl bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark inline-flex items-center justify-center shrink-0">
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

        <hr className="border-light-outline-variant dark:border-dark-outline-variant" />

        {/* Compact Exchange Rates Drawer Trigger (Directly under Base Currency) */}
        <button
          type="button"
          onClick={() => {
            hapticLight();
            setShowRatesModal(true);
          }}
          className="flex items-center justify-between gap-3 text-start"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark inline-flex items-center justify-center shrink-0">
              <AppIcon name="currency_exchange" size={19} />
            </span>
            <div className="min-w-0">
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {t.exchangeRatesTitle}
              </p>
              <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                <span dir="ltr" className="font-num tabular-nums inline-block">
                  1 {samplePairCode} = {formatAmount(samplePairRate, 2)} {settings.currency}
                </span>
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
        'bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark',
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
                        ? 'border-light-primary dark:border-dark-on-surface bg-light-surface-container-low dark:bg-dark-card-low'
                        : 'border-light-outline-variant dark:border-dark-border'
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
              <span className="w-8 h-8 rounded-lg bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark inline-flex items-center justify-center shrink-0">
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
                    ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm dark:shadow-none'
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
                    ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm dark:shadow-none'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {t.monday}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accordion 2: Manage Categories (Simplified Single Name Field + 14-Color Harmonized Picker) */}
      {renderAccordionCard(
        'categories',
        'grid_view',
        'bg-lavender-tint-light text-lavender-light dark:bg-lavender-tint-dark dark:text-lavender-dark',
        `${t.manageCategoriesLabel} (${categories.length})`,
        t.manageCategoriesSummary(categories.length),
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            {categories.map((cat, idx) => {
              const catTheme = getCategoryTheme(cat.color);
              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-transparent dark:border-dark-outline-variant"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 border ${catTheme.badgeBg} ${catTheme.badgeText} ${catTheme.badgeBorder}`}
                    >
                      <AppIcon name={cat.icon} size={16} />
                    </span>
                    <span className="font-label text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                      {getDefaultCategoryName(cat.id, cat.nameAr, cat.nameEn, settings.language)}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        hapticLight();
                        onReorderCategories(idx, idx - 1);
                      }}
                      className="w-7 h-7 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-card-high inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant disabled:opacity-25"
                      aria-label="Move category up"
                    >
                      <AppIcon name="chevron_up" size={15} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === categories.length - 1}
                      onClick={() => {
                        hapticLight();
                        onReorderCategories(idx, idx + 1);
                      }}
                      className="w-7 h-7 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-card-high inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant disabled:opacity-25"
                      aria-label="Move category down"
                    >
                      <AppIcon name="expand_more" size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditCat(cat)}
                      className="w-7 h-7 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-card-high inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      aria-label={t.editCategoryTitle}
                    >
                      <AppIcon name="edit" size={14} />
                    </button>
                    {!cat.isDefault && (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat.id)}
                        className="w-7 h-7 rounded-full hover:bg-coral-tint-light dark:hover:bg-coral-tint-dark inline-flex items-center justify-center text-coral-light dark:text-coral-dark"
                        aria-label={t.deleteItem}
                      >
                        <AppIcon name="delete" size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Simplified Single-Field Create / Edit Category Form */}
          <form
            onSubmit={handleSaveCategory}
            className="p-3.5 rounded-xl border border-light-outline-variant dark:border-dark-border flex flex-col gap-3"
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

            <div className="grid grid-cols-7 gap-2 justify-items-center py-0.5">
              {CATEGORY_COLOR_KEYS.map((k) => {
                const token = getCategoryTheme(k);
                const selected = catColor === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      hapticLight();
                      setCatColor(k);
                    }}
                    aria-label={k}
                    aria-pressed={selected}
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-transform shrink-0 ${token.swatchBg} ${
                      selected
                        ? 'ring-2 ring-light-primary dark:ring-dark-on-surface ring-offset-2 ring-offset-light-surface-container-lowest dark:ring-offset-dark-card scale-110'
                        : 'border border-black/10 dark:border-white/10 hover:scale-105'
                    }`}
                  >
                    {selected && (
                      <AppIcon
                        name="check"
                        size={14}
                        strokeWidth={2.8}
                        className={token.checkText}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Open Custom Emoji Input for Category */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => catEmojiInputRef.current?.focus()}
                className={`w-9 h-9 rounded-xl inline-flex items-center justify-center border shrink-0 transition-colors ${
                  !isKnownIconName(catIcon)
                    ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface border-light-primary dark:border-dark-on-surface'
                    : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border'
                }`}
                aria-label={t.customEmojiLabel}
              >
                {!isKnownIconName(catIcon) ? (
                  <span className="text-base leading-none">{catIcon}</span>
                ) : (
                  <AppIcon name="smile_plus" size={16} />
                )}
              </button>
              <input
                ref={catEmojiInputRef}
                type="text"
                value={!isKnownIconName(catIcon) ? catIcon : ''}
                onChange={(e) => {
                  const picked = extractLastGrapheme(e.target.value);
                  if (picked) setCatIcon(picked);
                }}
                placeholder={t.customEmojiPlaceholder}
                aria-label={t.customEmojiLabel}
                className="flex-1 min-w-0 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border text-[12px] px-3 py-2 text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant"
              />
            </div>

            <div className="grid grid-cols-6 gap-2 max-h-36 overflow-y-auto no-scrollbar p-0.5">
              {CATEGORY_ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setCatIcon(ic);
                  }}
                  className={`h-9 rounded-xl inline-flex items-center justify-center transition-colors ${
                    catIcon === ic
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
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
                className="flex-1 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface py-2.5 font-label text-[12px] font-semibold"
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

      {/* Accordion 2b: Payment Methods (Cards & Wallets) */}
      {renderAccordionCard(
        'paymentMethods',
        'credit_score',
        'bg-teal-tint-light text-teal-light dark:bg-teal-tint-dark dark:text-teal-dark',
        `${t.managePaymentMethodsTitle} (${paymentMethods.length})`,
        t.managePaymentMethodsSummary(paymentMethods.length),
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            {paymentMethods.map((pm) => {
              const pmTheme = getCategoryTheme(pm.color);
              return (
                <div
                  key={pm.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-transparent dark:border-dark-outline-variant"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 border ${pmTheme.badgeBg} ${pmTheme.badgeText} ${pmTheme.badgeBorder}`}
                    >
                      <AppIcon name={pm.icon} size={16} />
                    </span>
                    <span className="font-label text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                      {getPaymentMethodName(pm, settings.language)}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        hapticLight();
                        startEditPm(pm);
                      }}
                      className="w-7 h-7 rounded-full hover:bg-light-surface-container dark:hover:bg-dark-card-high inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      aria-label={t.editPaymentMethodTitle}
                    >
                      <AppIcon name="edit" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        hapticLight();
                        onDeletePaymentMethod(pm.id);
                      }}
                      className="w-7 h-7 rounded-full hover:bg-coral-tint-light dark:hover:bg-coral-tint-dark inline-flex items-center justify-center text-coral-light dark:text-coral-dark"
                      aria-label={t.deleteItem}
                    >
                      <AppIcon name="delete" size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleSavePaymentMethod}
            className="p-3.5 rounded-xl border border-light-outline-variant dark:border-dark-border flex flex-col gap-3"
          >
            <p className="font-label text-[12px] font-bold text-light-on-surface dark:text-dark-on-surface">
              {editingPmId ? t.editPaymentMethodTitle : t.addPaymentMethodTitle}
            </p>
            <input
              type="text"
              value={pmName}
              onChange={(e) => setPmName(e.target.value)}
              placeholder={t.paymentMethodNamePlaceholder}
              className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border text-[13px] px-3.5 py-2.5 text-light-on-surface dark:text-dark-on-surface"
            />
            <div className="grid grid-cols-7 gap-2 justify-items-center py-0.5">
              {CATEGORY_COLOR_KEYS.map((k) => {
                const token = getCategoryTheme(k);
                const selected = pmColor === k;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      hapticLight();
                      setPmColor(k);
                    }}
                    aria-label={k}
                    aria-pressed={selected}
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-transform shrink-0 ${token.swatchBg} ${
                      selected
                        ? 'ring-2 ring-light-primary dark:ring-dark-on-surface ring-offset-2 ring-offset-light-surface-container-lowest dark:ring-offset-dark-card scale-110'
                        : 'border border-black/10 dark:border-white/10 hover:scale-105'
                    }`}
                  >
                    {selected && (
                      <AppIcon name="check" size={14} strokeWidth={2.8} className={token.checkText} />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {PAYMENT_METHOD_ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setPmIcon(ic);
                  }}
                  className={`h-9 rounded-xl inline-flex items-center justify-center transition-colors ${
                    pmIcon === ic
                      ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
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
                className="flex-1 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface py-2.5 font-label text-[12px] font-semibold"
              >
                {t.savePaymentMethod}
              </button>
              {editingPmId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPmId(null);
                    setPmName('');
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

      {/* Accordion 3: App Lock & Security (Biometric + 4-Digit PIN, OFF by default) */}
      {renderAccordionCard(
        'security',
        appLock.enabled ? 'lock' : 'lock_open',
        appLock.enabled
          ? 'bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark'
          : 'bg-charcoal-tint-light text-charcoal-light dark:bg-charcoal-tint-dark dark:text-charcoal-dark',
        t.appLockTitle,
        appLock.enabled ? t.appLockSummaryOn(lockDelaySummaryLabel) : t.appLockSummaryOff,
        <AppLockSettingsCard
          appLock={settings.appLock}
          lang={settings.language}
          onUpdateAppLock={onUpdateAppLock}
          onToast={showToast}
        />
      )}

      {/* Accordion 4: Sounds & Notifications */}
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

      {/* Accordion 4: Android Widget Customization (visible on Android & dev preview) */}
      {(isAndroid || import.meta.env.DEV) &&
        renderAccordionCard(
          'widgets',
          'install_mobile',
          'bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark',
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
        'bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark',
        t.dataBackup,
        t.dataBackupSummary,
        <div className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant -my-1">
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
              <span className="w-9 h-9 rounded-xl bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark inline-flex items-center justify-center shrink-0">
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
              <span className="w-9 h-9 rounded-xl bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark inline-flex items-center justify-center shrink-0">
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
              <span className="w-9 h-9 rounded-xl bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark inline-flex items-center justify-center shrink-0">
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
              <span className="w-9 h-9 rounded-xl bg-lavender-tint-light text-lavender-light dark:bg-lavender-tint-dark dark:text-lavender-dark inline-flex items-center justify-center shrink-0">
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
              <span className="w-9 h-9 rounded-xl bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark inline-flex items-center justify-center shrink-0">
                <AppIcon name="delete_sweep" size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-title text-body-md font-semibold text-coral-light dark:text-coral-dark">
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
                  className="px-3 py-1.5 rounded-full bg-coral text-white dark:bg-coral-dark dark:text-[#3B0B0C] font-label text-[11px]"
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
                className="px-3 py-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-card-low border border-coral/30 dark:border-coral-dark/30 font-label text-label-sm text-coral-light dark:text-coral-dark shrink-0"
              >
                {t.deleteItem}
              </button>
            )}
          </div>
        </div>
      )}

      {/* PWA Install Card — COMPLETELY HIDDEN inside native Android Capacitor app */}
      {!isNative && (
        <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-4 border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none flex flex-col gap-2.5">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark inline-flex items-center justify-center shrink-0">
              <AppIcon name="install_mobile" size={18} />
            </span>
            <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              {t.installAppTitle}
            </h3>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t.installAppDesc}
          </p>
          {installPrompt ? (
            <button
              type="button"
              onClick={handleInstall}
              className="self-start mt-1 px-4 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface font-label text-label-md active:scale-95 transition-transform"
            >
              {t.installBtn}
            </button>
          ) : (
            <p className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.iosInstallHint}
            </p>
          )}
        </section>
      )}

      {/* Check for Updates Card */}
      <section className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card shadow-rema-card dark:shadow-none border border-light-outline-variant dark:border-dark-border overflow-hidden">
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

      <ExchangeRatesModal
        isOpen={showRatesModal}
        baseCurrency={settings.currency}
        usdToSarRate={settings.usdToSarRate}
        customRates={settings.customRates}
        ratesLastUpdated={settings.ratesLastUpdated}
        ratesSource={settings.ratesSource}
        items={state.items}
        lang={settings.language}
        onApplyOnlineRates={onApplyOnlineRates}
        onUpdateManualRate={onUpdateManualRate}
        onResetRates={onResetRates}
        onToast={showToast}
        onClose={() => setShowRatesModal(false)}
      />
    </div>
  );
};

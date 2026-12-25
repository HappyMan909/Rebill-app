import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  CLEAN_START_SCHEMA_TAG,
  CLEAN_START_VERSION,
  createEmptyState,
  DEFAULT_CATEGORIES,
} from '../data/seed';
import type {
  AccentPreset,
  AppSettings,
  AppState,
  Category,
  ExternalNotificationChannelType,
  Language,
  SoundId,
  SoundSettings,
  StartTabId,
  SubscriptionItem,
  ThemeMode,
  WidgetSettings,
} from '../types';
import {
  AudioBridge,
  audioManager,
  createDefaultSoundSettings,
  migrateSoundSettings,
  resolvePaidSoundEvent,
} from '../utils/audioManager';
import { getPaidKey } from '../utils/calculations';
import { isRtlLanguage, LANGUAGES } from '../utils/i18n';
import {
  applyExplicitChannelSoundChange,
  cancelAllScheduledNotifications,
  syncAllNotifications,
} from '../utils/notifications';
import {
  migrateWidgetSettings,
  syncNativeWidgets,
} from '../utils/widgetBridge';

const STORAGE_KEY = 'rebill_subscriptions_state_v1';
const VALID_LANGS = new Set<string>(LANGUAGES.map((l) => l.code));
const VALID_ACCENTS = new Set<string>(['classic', 'ocean', 'sage', 'terracotta', 'mono']);
const VALID_START_TABS = new Set<string>(['calendar', 'categories', 'insights']);

function persistState(nextState: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    return true;
  } catch {
    return false;
  }
}

function migrateSettings(raw?: Partial<AppSettings>): AppSettings {
  const language: Language =
    raw?.language && VALID_LANGS.has(raw.language) ? (raw.language as Language) : 'en';
  const theme: ThemeMode =
    raw?.theme === 'dark' || raw?.theme === 'system' || raw?.theme === 'light'
      ? raw.theme
      : 'light';
  const accentPreset: AccentPreset =
    raw?.accentPreset && VALID_ACCENTS.has(raw.accentPreset)
      ? (raw.accentPreset as AccentPreset)
      : 'classic';
  const defaultTab: StartTabId =
    raw?.defaultTab && VALID_START_TABS.has(raw.defaultTab)
      ? (raw.defaultTab as StartTabId)
      : 'calendar';
  const usdToSarRate =
    typeof raw?.usdToSarRate === 'number' && Number.isFinite(raw.usdToSarRate) && raw.usdToSarRate > 0
      ? raw.usdToSarRate
      : 3.75;
  const monthlyBudget =
    typeof raw?.monthlyBudget === 'number' && Number.isFinite(raw.monthlyBudget) && raw.monthlyBudget > 0
      ? raw.monthlyBudget
      : undefined;

  return {
    language,
    currency: raw?.currency || 'SAR',
    weekStartsOnSunday:
      typeof raw?.weekStartsOnSunday === 'boolean'
        ? raw.weekStartsOnSunday
        : language === 'ar',
    theme,
    accentPreset,
    defaultTab,
    monthlyBudget,
    usdToSarRate,
    customRates: raw?.customRates || {},
    onboardingCompleted: Boolean(raw?.onboardingCompleted),
    notificationTime:
      typeof raw?.notificationTime === 'string' && /^\d{2}:\d{2}$/.test(raw.notificationTime)
        ? raw.notificationTime
        : '10:00',
    sounds: migrateSoundSettings(raw?.sounds),
    widgets: migrateWidgetSettings(raw?.widgets),
  };
}

function migrateCategories(rawCats?: Category[]): Category[] {
  if (!Array.isArray(rawCats) || rawCats.length === 0) return DEFAULT_CATEGORIES;
  return rawCats.map((cat) => {
    // Smoothly upgrade old "Debts" terminology to softer "Payments & Installments"
    if (cat.id === 'debts') {
      return {
        ...cat,
        nameAr: cat.nameAr === 'الديون والأقساط' ? 'المدفوعات والأقساط' : cat.nameAr,
        nameEn: cat.nameEn === 'Debts & Installments' ? 'Payments & Installments' : cat.nameEn,
      };
    }
    return cat;
  });
}

function migrateItems(rawItems: SubscriptionItem[]): SubscriptionItem[] {
  return rawItems
    .filter((it): it is SubscriptionItem => Boolean(it && typeof it === 'object' && it.id))
    .map((it) => ({
      ...it,
      status: it.status === 'paused' ? 'paused' : 'active',
    }));
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      // Strictly additive, non-destructive migration:
      // NEVER wipe, reset, or overwrite existing user subscriptions, categories,
      // paid records, or settings across any future app version upgrade.
      if (parsed && typeof parsed === 'object') {
        const hasItemsArray = Array.isArray(parsed.items);
        const hasCategoriesArray = Array.isArray(parsed.categories);
        const hasPaidObject =
          Boolean(parsed.paidRecords) &&
          typeof parsed.paidRecords === 'object' &&
          !Array.isArray(parsed.paidRecords);
        const hasAnyUserData =
          hasItemsArray || hasCategoriesArray || hasPaidObject || Boolean(parsed.settings);

        if (hasAnyUserData) {
          const nextVersion =
            typeof parsed.version === 'number' && Number.isFinite(parsed.version)
              ? Math.max(CLEAN_START_VERSION, parsed.version)
              : CLEAN_START_VERSION;

          return {
            version: nextVersion,
            schemaTag: CLEAN_START_SCHEMA_TAG,
            items: hasItemsArray ? migrateItems(parsed.items!) : [],
            categories: hasCategoriesArray
              ? migrateCategories(parsed.categories)
              : DEFAULT_CATEGORIES.map((c) => ({ ...c })),
            paidRecords: hasPaidObject ? { ...parsed.paidRecords! } : {},
            settings: migrateSettings(parsed.settings),
          };
        }
      }
    }
  } catch {
    // Fallback cleanly to empty state only if storage is missing or unreadable JSON
  }
  const empty = createEmptyState();
  return {
    ...empty,
    version: CLEAN_START_VERSION,
    schemaTag: CLEAN_START_SCHEMA_TAG,
    settings: migrateSettings(empty.settings),
  };
}

export function useAppStore() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  useEffect(() => {
    persistState(state);
  }, [state]);

  // Keep AudioManager synced with persisted sound preferences (never plays audio on launch/sync)
  useEffect(() => {
    const soundSettings = migrateSoundSettings(state.settings.sounds);
    audioManager.setSettings(soundSettings);
    audioManager.preload();
  }, [state.settings.sounds]);

  // Sync HTML dir, lang & title across all 10 languages
  useEffect(() => {
    const lang = state.settings.language;
    const rtl = isRtlLanguage(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    document.title =
      lang === 'ar'
        ? 'Rebill — مدير الاشتراكات والفواتير'
        : 'Rebill — Subscriptions & Payments Manager';
  }, [state.settings.language]);

  // Sync Accent Style preset attribute
  useEffect(() => {
    document.documentElement.dataset.accent = state.settings.accentPreset || 'classic';
  }, [state.settings.accentPreset]);

  // Sync Dark Mode class, PWA theme-color, native Android StatusBar & system-theme widget refresh
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldBeDark =
        state.settings.theme === 'dark' ||
        (state.settings.theme === 'system' && media.matches);
      document.documentElement.classList.toggle('dark', shouldBeDark);
      const barColor = shouldBeDark ? '#111110' : '#F7F7F5';
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', barColor);
      }
      if (Capacitor.isNativePlatform()) {
        // Apply native WindowInsetsControllerCompat + decor background (works reliably on Android 15+ SDK 35)
        AudioBridge.setSystemBars({
          isDark: shouldBeDark,
          backgroundColor: barColor,
        }).catch(() => {});
        StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
        StatusBar.setBackgroundColor({ color: barColor }).catch(() => {});
        StatusBar.setStyle({
          style: shouldBeDark ? Style.Dark : Style.Light,
        }).catch(() => {});
      }
      // Refresh widgets if system appearance flips while following app/system theme
      syncNativeWidgets(stateRef.current).catch(() => {});
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => media.removeEventListener('change', applyTheme);
  }, [state.settings.theme]);

  // Sync native Android notifications whenever data or notification settings change
  useEffect(() => {
    syncAllNotifications(state.items, state.paidRecords, state.settings).catch(() => {});
  }, [
    state.items,
    state.paidRecords,
    state.settings.notificationTime,
    state.settings.language,
    state.settings.currency,
    state.settings.usdToSarRate,
    state.settings.customRates,
    state.settings.sounds?.channelIds.general,
    state.settings.sounds?.channelIds.upcoming,
    state.settings.sounds?.channelIds.due,
    state.settings.sounds?.externalSounds.general,
    state.settings.sounds?.externalSounds.upcoming,
    state.settings.sounds?.externalSounds.due,
  ]);

  // Sync native Android Home Screen Widgets whenever relevant data or appearance settings change
  useEffect(() => {
    syncNativeWidgets(state).catch(() => {});
  }, [
    state.items,
    state.paidRecords,
    state.categories,
    state.settings.theme,
    state.settings.accentPreset,
    state.settings.language,
    state.settings.currency,
    state.settings.usdToSarRate,
    state.settings.customRates,
    state.settings.widgets,
  ]);

  const addItem = useCallback(
    (item: Omit<SubscriptionItem, 'id' | 'createdAt'>): SubscriptionItem | null => {
      const cleanedName = item.name?.trim();
      if (!cleanedName || !Number.isFinite(item.amount) || item.amount <= 0) {
        return null;
      }

      const newItem: SubscriptionItem = {
        status: 'active',
        ...item,
        name: cleanedName,
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: new Date().toISOString(),
      };

      const prev = stateRef.current;
      const nextState: AppState = {
        ...prev,
        items: [newItem, ...prev.items],
      };

      if (!persistState(nextState)) {
        // Failed save: NEVER play audio
        return null;
      }

      stateRef.current = nextState;
      setState(nextState);
      audioManager.playInternalEvent('itemAdded');
      return newItem;
    },
    []
  );

  const updateItem = useCallback((id: string, updates: Partial<SubscriptionItem>) => {
    // Editing an existing item NEVER triggers audio
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...updates } : it)),
    }));
  }, []);

  const deleteItem = useCallback((id: string) => {
    // Deleting an item NEVER triggers audio (not even monthCompleted)
    setState((prev) => {
      const nextPaid = { ...prev.paidRecords };
      for (const k of Object.keys(nextPaid)) {
        if (k.startsWith(`${id}::`)) delete nextPaid[k];
      }
      return {
        ...prev,
        items: prev.items.filter((it) => it.id !== id),
        paidRecords: nextPaid,
      };
    });
  }, []);

  const togglePause = useCallback((itemId: string) => {
    // Pausing/resuming NEVER triggers audio
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) =>
        it.id === itemId
          ? { ...it, status: it.status === 'paused' ? 'active' : 'paused' }
          : it
      ),
    }));
  }, []);

  const togglePaid = useCallback((itemId: string, year: number, month0: number): boolean => {
    const prev = stateRef.current;
    if (!prev.items.some((it) => it.id === itemId)) {
      return false;
    }

    const key = getPaidKey(itemId, year, month0);
    const currentlyPaid = Boolean(prev.paidRecords[key]);
    const nextPaid = { ...prev.paidRecords };

    if (currentlyPaid) {
      delete nextPaid[key];
    } else {
      nextPaid[key] = true;
    }

    const nextItems = prev.items.map((item) => {
      if (item.id !== itemId || item.cycle !== 'debt') return item;
      const delta = currentlyPaid ? -1 : 1;
      const totalAmt =
        item.totalDebtAmount && item.totalDebtAmount > 0
          ? item.totalDebtAmount
          : item.amount * (item.totalInstallments || 1);
      const nextPaidAmt = Math.max(
        0,
        Math.min(totalAmt, (item.paidDebtAmount ?? 0) + delta * item.amount)
      );
      const totalInst = item.totalInstallments ?? 0;
      const nextPaidInst =
        totalInst > 0
          ? Math.max(0, Math.min(totalInst, (item.paidInstallments ?? 0) + delta))
          : item.paidInstallments;

      return {
        ...item,
        paidDebtAmount: Number(nextPaidAmt.toFixed(2)),
        paidInstallments: nextPaidInst,
      };
    });

    const nextState: AppState = {
      ...prev,
      items: nextItems,
      paidRecords: nextPaid,
    };

    if (!persistState(nextState)) {
      // Failed save: NEVER play audio
      return false;
    }

    stateRef.current = nextState;
    setState(nextState);

    // Play ONLY when settling (unpaid -> paid); monthCompleted replaces itemSettled (never both)
    const soundEvent = resolvePaidSoundEvent({
      wasPaid: currentlyPaid,
      prevItems: prev.items,
      prevPaid: prev.paidRecords,
      nextItems,
      nextPaid,
      targetYear: year,
      targetMonth0: month0,
    });
    if (soundEvent) {
      audioManager.playInternalEvent(soundEvent);
    }

    return true;
  }, []);

  const addCategory = useCallback((cat: Omit<Category, 'id'>) => {
    const newCat: Category = {
      ...cat,
      id: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      categories: [...prev.categories, newCat],
    }));
    return newCat;
  }, []);

  const updateCategory = useCallback((catId: string, updates: Partial<Category>) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => (c.id === catId ? { ...c, ...updates } : c)),
    }));
  }, []);

  const deleteCategory = useCallback((catId: string) => {
    setState((prev) => {
      const target = prev.categories.find((c) => c.id === catId);
      if (!target || target.isDefault) return prev;
      return {
        ...prev,
        categories: prev.categories.filter((c) => c.id !== catId),
        items: prev.items.map((it) =>
          it.categoryId === catId ? { ...it, categoryId: 'apps' } : it
        ),
      };
    });
  }, []);

  const updateSettings = useCallback((updates: Partial<AppSettings>) => {
    setState((prev) => {
      const nextSettings: AppSettings = { ...prev.settings, ...updates };
      if (updates.language && updates.weekStartsOnSunday === undefined) {
        nextSettings.weekStartsOnSunday = updates.language === 'ar';
      }
      return {
        ...prev,
        settings: nextSettings,
      };
    });
  }, []);

  const updateSoundSettings = useCallback((updates: Partial<SoundSettings>) => {
    setState((prev) => {
      const currentSounds = migrateSoundSettings(prev.settings.sounds);
      const nextSounds: SoundSettings = migrateSoundSettings({
        ...currentSounds,
        ...updates,
        internalSounds: {
          ...currentSounds.internalSounds,
          ...(updates.internalSounds || {}),
        },
        externalSounds: {
          ...currentSounds.externalSounds,
          ...(updates.externalSounds || {}),
        },
        channelIds: {
          ...currentSounds.channelIds,
          ...(updates.channelIds || {}),
        },
      });
      return {
        ...prev,
        settings: {
          ...prev.settings,
          sounds: nextSounds,
        },
      };
    });
  }, []);

  const updateExternalSound = useCallback(
    async (channelType: ExternalNotificationChannelType, soundId: SoundId) => {
      const cur = stateRef.current;
      const currentSounds = migrateSoundSettings(cur.settings.sounds);
      const oldChannelId = currentSounds.channelIds[channelType];

      const newChannelId = await applyExplicitChannelSoundChange({
        type: channelType,
        oldChannelId,
        newSound: soundId,
        lang: cur.settings.language,
      });

      setState((prev) => {
        const prevSounds = migrateSoundSettings(prev.settings.sounds);
        return {
          ...prev,
          settings: {
            ...prev.settings,
            sounds: {
              ...prevSounds,
              externalSounds: {
                ...prevSounds.externalSounds,
                [channelType]: soundId,
              },
              channelIds: {
                ...prevSounds.channelIds,
                [channelType]: newChannelId,
              },
            },
          },
        };
      });
    },
    []
  );

  const restoreDefaultSounds = useCallback(async () => {
    const cur = stateRef.current;
    const currentSounds = migrateSoundSettings(cur.settings.sounds);
    const defaults = createDefaultSoundSettings();

    const types: ExternalNotificationChannelType[] = ['general', 'upcoming', 'due'];
    const nextChannelIds = { ...defaults.channelIds };

    for (const type of types) {
      const oldId = currentSounds.channelIds[type];
      const defSound = defaults.externalSounds[type];
      if (currentSounds.externalSounds[type] !== defSound || oldId !== defaults.channelIds[type]) {
        nextChannelIds[type] = await applyExplicitChannelSoundChange({
          type,
          oldChannelId: oldId,
          newSound: defSound,
          lang: cur.settings.language,
        });
      }
    }

    const restored: SoundSettings = {
      ...defaults,
      channelIds: nextChannelIds,
    };

    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        sounds: restored,
      },
    }));
  }, []);

  const updateWidgetSettings = useCallback((updates: Partial<WidgetSettings>) => {
    setState((prev) => {
      const currentWidgets = migrateWidgetSettings(prev.settings.widgets);
      return {
        ...prev,
        settings: {
          ...prev.settings,
          widgets: migrateWidgetSettings({
            ...currentWidgets,
            ...updates,
          }),
        },
      };
    });
  }, []);

  const refreshWidgetsNow = useCallback(async (): Promise<boolean> => {
    return syncNativeWidgets(stateRef.current);
  }, []);

  const completeOnboarding = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        onboardingCompleted: true,
      },
    }));
  }, []);

  const reopenOnboarding = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        onboardingCompleted: false,
      },
    }));
  }, []);

  const clearAll = useCallback(() => {
    setState((prev) => {
      const nextState: AppState = {
        ...prev,
        version: CLEAN_START_VERSION,
        schemaTag: CLEAN_START_SCHEMA_TAG,
        items: [],
        categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
        paidRecords: {},
      };
      persistState(nextState);
      stateRef.current = nextState;
      cancelAllScheduledNotifications().catch(() => {});
      syncNativeWidgets(nextState).catch(() => {});
      return nextState;
    });
  }, []);

  const exportBackup = useCallback((): string => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importBackup = useCallback((jsonStr: string): boolean => {
    try {
      const parsed = JSON.parse(jsonStr) as Partial<AppState>;
      if (!parsed || !Array.isArray(parsed.items)) return false;
      setState((prev) => ({
        version: CLEAN_START_VERSION,
        schemaTag: CLEAN_START_SCHEMA_TAG,
        items: migrateItems(parsed.items!),
        categories: migrateCategories(parsed.categories),
        paidRecords: parsed.paidRecords || {},
        settings: parsed.settings
          ? { ...migrateSettings(parsed.settings), onboardingCompleted: true }
          : prev.settings,
      }));
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    state,
    addItem,
    updateItem,
    deleteItem,
    togglePause,
    togglePaid,
    addCategory,
    updateCategory,
    deleteCategory,
    updateSettings,
    updateSoundSettings,
    updateExternalSound,
    restoreDefaultSounds,
    updateWidgetSettings,
    refreshWidgetsNow,
    completeOnboarding,
    reopenOnboarding,
    clearAll,
    exportBackup,
    importBackup,
  };
}

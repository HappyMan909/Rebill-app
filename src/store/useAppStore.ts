import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import {
  CLEAN_START_SCHEMA_TAG,
  CLEAN_START_VERSION,
  createEmptyState,
  DEFAULT_CATEGORIES,
  DEFAULT_PAYMENT_METHODS,
} from '../data/seed';
import { computeUpdatedRatesForPair } from '../data/currencies';
import type {
  AccentPreset,
  AppLockSettings,
  AppSettings,
  AppState,
  BillingCycle,
  Category,
  ExternalNotificationChannelType,
  Language,
  PaidRecords,
  PaymentMethod,
  SoundId,
  SoundSettings,
  StartTabId,
  SubscriptionItem,
  SubscriptionStatus,
  ThemeMode,
  WidgetSettings,
} from '../types';
import { migrateAppLockSettings } from '../utils/appLock';
import {
  AudioBridge,
  audioManager,
  createDefaultSoundSettings,
  migrateSoundSettings,
  resolvePaidSoundEvent,
} from '../utils/audioManager';
import {
  addMonthsClamped,
  getEffectiveEndDate,
  getPaidKey,
  getTodayIso,
  isInstallmentCycle,
  isPrepaidCycle,
  isValidIsoDate,
  parseIsoDate,
  round2,
  toIsoDate,
} from '../utils/calculations';
import { setHapticsEnabled } from '../utils/haptics';
import { isRtlLanguage, LANGUAGES } from '../utils/i18n';
import {
  applyExplicitChannelSoundChange,
  cancelAllScheduledNotifications,
  sendInstallmentCompletedNotification,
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
    lastSelectedCategoryId:
      typeof raw?.lastSelectedCategoryId === 'string' && raw.lastSelectedCategoryId.trim()
        ? raw.lastSelectedCategoryId
        : undefined,
    monthlyBudget,
    usdToSarRate,
    customRates: raw?.customRates || {},
    ratesLastUpdated:
      typeof raw?.ratesLastUpdated === 'string' ? raw.ratesLastUpdated : undefined,
    ratesSource:
      raw?.ratesSource === 'online' || raw?.ratesSource === 'manual'
        ? raw.ratesSource
        : 'default',
    onboardingCompleted: Boolean(raw?.onboardingCompleted),
    notificationTime:
      typeof raw?.notificationTime === 'string' && /^\d{2}:\d{2}$/.test(raw.notificationTime)
        ? raw.notificationTime
        : '10:00',
    sounds: migrateSoundSettings(raw?.sounds),
    widgets: migrateWidgetSettings(raw?.widgets),
    appLock: migrateAppLockSettings(raw?.appLock),
  };
}

function migratePaymentMethods(rawMethods?: PaymentMethod[]): PaymentMethod[] {
  if (!Array.isArray(rawMethods) || rawMethods.length === 0) {
    return DEFAULT_PAYMENT_METHODS.map((pm) => ({ ...pm }));
  }
  return rawMethods
    .filter((pm): pm is PaymentMethod => Boolean(pm && typeof pm === 'object' && pm.id))
    .map((pm) => ({
      ...pm,
      nameAr: pm.nameAr || pm.nameEn || 'Card',
      nameEn: pm.nameEn || pm.nameAr || 'Card',
      icon: pm.icon || 'credit_score',
      color: pm.color || 'mint',
    }));
}

function inferPaymentMethodId(
  legacyText: string | undefined,
  paymentMethods: PaymentMethod[]
): string | undefined {
  const norm = legacyText?.trim().toLowerCase();
  if (!norm) return undefined;
  const direct = paymentMethods.find(
    (pm) =>
      pm.nameAr.toLowerCase() === norm ||
      pm.nameEn.toLowerCase() === norm ||
      pm.id.toLowerCase() === norm
  );
  if (direct) return direct.id;
  if (norm.includes('mada') || norm.includes('مدى')) return 'mada';
  if (norm.includes('travel') || norm.includes('السفر')) return 'travel_card';
  if (norm.includes('stc')) return 'stc_pay';
  if (norm.includes('apple')) return 'apple_pay';
  if (norm.includes('visa') || norm.includes('master')) return 'visa_mastercard';
  return undefined;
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

function normalizeCycle(rawCycle: unknown): BillingCycle {
  if (rawCycle === 'debt' || rawCycle === 'installment') return 'installment';
  if (
    rawCycle === 'monthly' ||
    rawCycle === 'quarterly' ||
    rawCycle === 'semi_annual' ||
    rawCycle === 'yearly' ||
    rawCycle === 'prepaid'
  ) {
    return rawCycle;
  }
  return 'monthly';
}

function findEarliestPaidMonthIso(
  itemId: string,
  anchorDay: number,
  paidRecords?: PaidRecords
): string | null {
  if (!paidRecords) return null;
  const prefix = `${itemId}::`;
  let earliestYm: string | null = null;
  for (const [k, val] of Object.entries(paidRecords)) {
    if (!val || !k.startsWith(prefix)) continue;
    const ym = k.slice(prefix.length);
    if (/^\d{4}-\d{2}$/.test(ym)) {
      if (!earliestYm || ym < earliestYm) earliestYm = ym;
    }
  }
  if (!earliestYm) return null;
  const [y, m] = earliestYm.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  return toIsoDate(y, m - 1, Math.min(anchorDay, maxDay));
}

function migrateItems(
  rawItems: SubscriptionItem[],
  paidRecords?: PaidRecords,
  paymentMethods: PaymentMethod[] = DEFAULT_PAYMENT_METHODS,
  now: Date = new Date()
): SubscriptionItem[] {
  const todayIso = getTodayIso(now);

  return rawItems
    .filter((it): it is SubscriptionItem => Boolean(it && typeof it === 'object' && it.id))
    .map((it) => {
      const cycle = normalizeCycle((it as { cycle?: unknown }).cycle);
      const validRenewal = isValidIsoDate(it.renewalDate) ? it.renewalDate : undefined;
      const createdDate =
        typeof it.createdAt === 'string' && isValidIsoDate(it.createdAt.slice(0, 10))
          ? it.createdAt.slice(0, 10)
          : undefined;
      const renewalDate = validRenewal || createdDate || todayIso;
      const anchor = parseIsoDate(renewalDate);

      let startDate = isValidIsoDate(it.startDate) ? it.startDate : '';
      if (!startDate) {
        // Additive non-destructive default for legacy items missing startDate:
        // Anchor to current billing cycle / createdAt / earliest paid record so
        // existing items stay visible in their real months without creating ancient ghosts.
        const earliestPaid = findEarliestPaidMonthIso(it.id, anchor.day, paidRecords);

        if (isInstallmentCycle(cycle)) {
          const renewalMonthPaid = Boolean(
            paidRecords?.[getPaidKey(it.id, anchor.year, anchor.month0)]
          );
          const paidInst = Math.max(0, it.paidInstallments ?? 0);
          const priorPaidMonths = renewalMonthPaid ? Math.max(0, paidInst - 1) : paidInst;
          const inferredStart =
            priorPaidMonths > 0
              ? addMonthsClamped(renewalDate, -priorPaidMonths)
              : createdDate && createdDate < renewalDate
              ? createdDate
              : renewalDate;
          startDate =
            earliestPaid && earliestPaid < inferredStart ? earliestPaid : inferredStart;
        } else {
          const candidates = [renewalDate, createdDate, earliestPaid].filter(
            (d): d is string => Boolean(d)
          );
          candidates.sort();
          startDate = candidates[0] || todayIso;
        }
      }

      let endDate = isValidIsoDate(it.endDate) ? it.endDate : undefined;
      if (isPrepaidCycle(cycle) && !endDate) {
        const months =
          it.prepaidDurationMonths && it.prepaidDurationMonths > 0
            ? it.prepaidDurationMonths
            : 1;
        endDate = validRenewal && validRenewal >= startDate
          ? validRenewal
          : addMonthsClamped(startDate, months);
      } else if (
        isInstallmentCycle(cycle) &&
        !endDate &&
        it.totalInstallments &&
        it.totalInstallments > 0
      ) {
        endDate = addMonthsClamped(startDate, it.totalInstallments - 1);
      }

      let status: SubscriptionStatus =
        it.status === 'paused' ||
        it.status === 'completed' ||
        it.status === 'expired'
          ? it.status
          : 'active';

      if (status !== 'paused') {
        if (isPrepaidCycle(cycle) && endDate && todayIso > endDate) {
          status = 'expired';
        } else if (
          isInstallmentCycle(cycle) &&
          typeof it.totalInstallments === 'number' &&
          it.totalInstallments > 0 &&
          typeof it.paidInstallments === 'number' &&
          it.paidInstallments >= it.totalInstallments
        ) {
          status = 'completed';
        }
      }

      const matchedPaymentMethodId =
        it.paymentMethodId && paymentMethods.some((pm) => pm.id === it.paymentMethodId)
          ? it.paymentMethodId
          : inferPaymentMethodId(it.paymentMethod, paymentMethods);

      return {
        ...it,
        cycle,
        startDate,
        endDate,
        renewalDate: isPrepaidCycle(cycle) && endDate ? endDate : renewalDate,
        status,
        paymentMethodId: matchedPaymentMethodId,
      };
    });
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      // Strictly additive, non-destructive migration:
      // NEVER wipe, reset, or overwrite existing user subscriptions, categories,
      // payment methods, paid records, or settings across any future app version upgrade.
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

          const nextPaidRecords = hasPaidObject ? { ...parsed.paidRecords! } : {};
          const nextPaymentMethods = migratePaymentMethods(parsed.paymentMethods);

          return {
            version: nextVersion,
            schemaTag: CLEAN_START_SCHEMA_TAG,
            items: hasItemsArray
              ? migrateItems(parsed.items!, nextPaidRecords, nextPaymentMethods)
              : [],
            categories: hasCategoriesArray
              ? migrateCategories(parsed.categories)
              : DEFAULT_CATEGORIES.map((c) => ({ ...c })),
            paymentMethods: nextPaymentMethods,
            paidRecords: nextPaidRecords,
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
    paymentMethods: migratePaymentMethods(empty.paymentMethods),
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

  // Keep AudioManager & Haptics synced with persisted sound/haptics preferences (never plays audio on launch/sync)
  useEffect(() => {
    const soundSettings = migrateSoundSettings(state.settings.sounds);
    audioManager.setSettings(soundSettings);
    audioManager.preload();
    setHapticsEnabled(soundSettings.hapticsEnabled ?? soundSettings.internalEnabled);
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
  useLayoutEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    let rafId = 0;
    let widgetTimerId = 0;

    const applyTheme = () => {
      const shouldBeDark =
        state.settings.theme === 'dark' ||
        (state.settings.theme === 'system' && media.matches);
      const html = document.documentElement;
      const isChanging = html.classList.contains('dark') !== shouldBeDark;

      if (isChanging) {
        html.classList.add('theme-switching');
      }
      html.classList.toggle('dark', shouldBeDark);
      if (isChanging) {
        // Force synchronous style flush so all surfaces switch in a single atomic frame
        void html.offsetHeight;
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          html.classList.remove('theme-switching');
        });
      }

      const barColor = shouldBeDark ? '#000000' : '#F6F7F8';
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
      // Defer widget refresh slightly so native bridge never contends with theme repaint
      window.clearTimeout(widgetTimerId);
      widgetTimerId = window.setTimeout(() => {
        syncNativeWidgets(stateRef.current).catch(() => {});
      }, 120);
    };

    applyTheme();
    media.addEventListener('change', applyTheme);
    return () => {
      media.removeEventListener('change', applyTheme);
      cancelAnimationFrame(rafId);
      window.clearTimeout(widgetTimerId);
      document.documentElement.classList.remove('theme-switching');
    };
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
    state.paymentMethods,
    state.settings.theme,
    state.settings.accentPreset,
    state.settings.language,
    state.settings.currency,
    state.settings.usdToSarRate,
    state.settings.customRates,
    state.settings.widgets,
  ]);

  const [completedInstallmentName, setCompletedInstallmentName] = useState<string | null>(null);
  const dismissCompletedInstallment = useCallback(() => setCompletedInstallmentName(null), []);

  const addItem = useCallback(
    (item: Omit<SubscriptionItem, 'id' | 'createdAt'>): SubscriptionItem | null => {
      const cleanedName = item.name?.trim();
      if (!cleanedName || !Number.isFinite(item.amount) || item.amount <= 0) {
        return null;
      }

      const todayIso = getTodayIso();
      const startDate = isValidIsoDate(item.startDate)
        ? item.startDate
        : isValidIsoDate(item.renewalDate)
        ? item.renewalDate
        : todayIso;

      let endDate = isValidIsoDate(item.endDate) ? item.endDate : undefined;
      if (isPrepaidCycle(item.cycle) && !endDate) {
        const months =
          item.prepaidDurationMonths && item.prepaidDurationMonths > 0
            ? item.prepaidDurationMonths
            : 1;
        endDate = addMonthsClamped(startDate, months);
      } else if (
        isInstallmentCycle(item.cycle) &&
        item.totalInstallments &&
        item.totalInstallments > 0
      ) {
        endDate = addMonthsClamped(startDate, item.totalInstallments - 1);
      }

      let status: SubscriptionStatus = item.status || 'active';
      if (status !== 'paused') {
        if (isPrepaidCycle(item.cycle) && endDate && todayIso > endDate) {
          status = 'expired';
        } else if (
          isInstallmentCycle(item.cycle) &&
          item.totalInstallments &&
          item.totalInstallments > 0 &&
          (item.paidInstallments ?? 0) >= item.totalInstallments
        ) {
          status = 'completed';
        }
      }

      const newItem: SubscriptionItem = {
        ...item,
        name: cleanedName,
        startDate,
        endDate,
        renewalDate:
          isPrepaidCycle(item.cycle) && endDate
            ? endDate
            : isValidIsoDate(item.renewalDate)
            ? item.renewalDate
            : startDate,
        status,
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
    const todayIso = getTodayIso();
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) => {
        if (it.id !== id) return it;
        const merged: SubscriptionItem = { ...it, ...updates };
        const startDate = isValidIsoDate(merged.startDate)
          ? merged.startDate
          : isValidIsoDate(merged.renewalDate)
          ? merged.renewalDate
          : todayIso;
        let endDate = isValidIsoDate(merged.endDate) ? merged.endDate : undefined;

        if (isPrepaidCycle(merged.cycle)) {
          if (!endDate) {
            const months =
              merged.prepaidDurationMonths && merged.prepaidDurationMonths > 0
                ? merged.prepaidDurationMonths
                : 1;
            endDate = addMonthsClamped(startDate, months);
          }
          merged.renewalDate = endDate;
        } else if (
          isInstallmentCycle(merged.cycle) &&
          merged.totalInstallments &&
          merged.totalInstallments > 0
        ) {
          endDate = addMonthsClamped(startDate, merged.totalInstallments - 1);
        }

        let nextStatus: SubscriptionStatus = merged.status || 'active';
        if (nextStatus !== 'paused') {
          if (isPrepaidCycle(merged.cycle) && endDate) {
            nextStatus = todayIso > endDate ? 'expired' : 'active';
          } else if (
            isInstallmentCycle(merged.cycle) &&
            merged.totalInstallments &&
            merged.totalInstallments > 0
          ) {
            nextStatus =
              (merged.paidInstallments ?? 0) >= merged.totalInstallments
                ? 'completed'
                : 'active';
          } else if (nextStatus === 'expired' || nextStatus === 'completed') {
            nextStatus = 'active';
          }
        }

        return {
          ...merged,
          startDate,
          endDate,
          status: nextStatus,
        };
      }),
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
    const todayIso = getTodayIso();
    setState((prev) => ({
      ...prev,
      items: prev.items.map((it) => {
        if (it.id !== itemId) return it;
        if (it.status === 'paused') {
          const endIso = getEffectiveEndDate(it);
          const resumedStatus: SubscriptionStatus =
            isPrepaidCycle(it.cycle) && endIso && todayIso > endIso
              ? 'expired'
              : isInstallmentCycle(it.cycle) &&
                it.totalInstallments &&
                it.totalInstallments > 0 &&
                (it.paidInstallments ?? 0) >= it.totalInstallments
              ? 'completed'
              : 'active';
          return { ...it, status: resumedStatus };
        }
        return { ...it, status: 'paused' };
      }),
    }));
  }, []);

  const togglePaid = useCallback((itemId: string, year: number, month0: number): boolean => {
    const prev = stateRef.current;
    const targetItem = prev.items.find((it) => it.id === itemId);
    if (!targetItem || isPrepaidCycle(targetItem.cycle)) {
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

    let newlyCompletedItem: SubscriptionItem | null = null;

    const nextItems = prev.items.map((item) => {
      if (item.id !== itemId || !isInstallmentCycle(item.cycle)) return item;
      const delta = currentlyPaid ? -1 : 1;
      const totalInst = item.totalInstallments ?? 0;
      const totalAmt =
        item.totalDebtAmount && item.totalDebtAmount > 0
          ? item.totalDebtAmount
          : round2(item.amount * Math.max(1, totalInst || 1));

      const nextPaidInst =
        totalInst > 0
          ? Math.max(0, Math.min(totalInst, (item.paidInstallments ?? 0) + delta))
          : item.paidInstallments;

      const nextPaidAmt =
        totalInst > 0 && typeof nextPaidInst === 'number'
          ? nextPaidInst >= totalInst
            ? totalAmt
            : Math.max(0, Math.min(totalAmt, round2((item.paidDebtAmount ?? 0) + delta * item.amount)))
          : Math.max(0, Math.min(totalAmt, round2((item.paidDebtAmount ?? 0) + delta * item.amount)));

      const reachedCompletion =
        !currentlyPaid && totalInst > 0 && typeof nextPaidInst === 'number' && nextPaidInst >= totalInst;

      const nextStatus: SubscriptionStatus =
        reachedCompletion
          ? 'completed'
          : currentlyPaid && item.status === 'completed' && totalInst > 0 && (nextPaidInst ?? 0) < totalInst
          ? 'active'
          : item.status || 'active';

      const updated: SubscriptionItem = {
        ...item,
        paidDebtAmount: round2(nextPaidAmt),
        paidInstallments: nextPaidInst,
        status: nextStatus,
      };

      if (reachedCompletion && item.status !== 'completed') {
        newlyCompletedItem = updated;
      }

      return updated;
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

    if (newlyCompletedItem) {
      const doneItem = newlyCompletedItem as SubscriptionItem;
      setCompletedInstallmentName(doneItem.name);
      sendInstallmentCompletedNotification(doneItem, prev.settings).catch(() => {});
    }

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

  const reorderCategories = useCallback((fromIndex: number, toIndex: number) => {
    setState((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.categories.length ||
        toIndex >= prev.categories.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev.categories];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return {
        ...prev,
        categories: next,
      };
    });
  }, []);

  const addPaymentMethod = useCallback((pm: Omit<PaymentMethod, 'id'>): PaymentMethod => {
    const newPm: PaymentMethod = {
      ...pm,
      id: `pm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      paymentMethods: [...prev.paymentMethods, newPm],
    }));
    return newPm;
  }, []);

  const updatePaymentMethod = useCallback(
    (pmId: string, updates: Partial<PaymentMethod>) => {
      setState((prev) => ({
        ...prev,
        paymentMethods: prev.paymentMethods.map((pm) =>
          pm.id === pmId ? { ...pm, ...updates } : pm
        ),
      }));
    },
    []
  );

  const deletePaymentMethod = useCallback((pmId: string) => {
    setState((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.filter((pm) => pm.id !== pmId),
      items: prev.items.map((it) =>
        it.paymentMethodId === pmId
          ? { ...it, paymentMethodId: undefined, paymentMethod: undefined }
          : it
      ),
    }));
  }, []);

  const updateAppLockSettings = useCallback((updates: Partial<AppLockSettings>) => {
    setState((prev) => {
      const current = migrateAppLockSettings(prev.settings.appLock);
      const nextLock = migrateAppLockSettings({
        ...current,
        ...updates,
      });
      return {
        ...prev,
        settings: {
          ...prev.settings,
          appLock: nextLock,
        },
      };
    });
  }, []);

  const applyOnlineExchangeRates = useCallback(
    (rates: Record<string, number>, updatedAt: string) => {
      setState((prev) => {
        const nextCustom = {
          ...(prev.settings.customRates || {}),
          ...rates,
        };
        const nextUsdToSar =
          typeof rates.SAR === 'number' && rates.SAR > 0
            ? Number(rates.SAR.toFixed(4))
            : prev.settings.usdToSarRate;
        return {
          ...prev,
          settings: {
            ...prev.settings,
            customRates: nextCustom,
            usdToSarRate: nextUsdToSar,
            ratesLastUpdated: updatedAt,
            ratesSource: 'online',
          },
        };
      });
    },
    []
  );

  const updateManualCurrencyRate = useCallback(
    (foreignCode: string, unitsInBase: number) => {
      setState((prev) => {
        const { customRates, usdToSarRate } = computeUpdatedRatesForPair({
          foreignCode,
          baseCode: prev.settings.currency,
          unitsInBase,
          currentUsdToSarRate: prev.settings.usdToSarRate,
          currentCustomRates: prev.settings.customRates,
        });
        return {
          ...prev,
          settings: {
            ...prev.settings,
            customRates,
            usdToSarRate,
            ratesLastUpdated: new Date().toISOString(),
            ratesSource: 'manual',
          },
        };
      });
    },
    []
  );

  const resetExchangeRates = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        customRates: {},
        usdToSarRate: 3.75,
        ratesLastUpdated: undefined,
        ratesSource: 'default',
      },
    }));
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
        paymentMethods: DEFAULT_PAYMENT_METHODS.map((pm) => ({ ...pm })),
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
    // Strip device-local PIN hash from exported backup so restoring never locks another device
    const safeState: AppState = {
      ...state,
      settings: {
        ...state.settings,
        appLock: undefined,
      },
    };
    return JSON.stringify(safeState, null, 2);
  }, [state]);

  const importBackup = useCallback((jsonStr: string): boolean => {
    try {
      const parsed = JSON.parse(jsonStr) as Partial<AppState>;
      if (!parsed || !Array.isArray(parsed.items)) return false;
      const nextPaid = parsed.paidRecords || {};
      const nextPaymentMethods = migratePaymentMethods(parsed.paymentMethods);
      setState((prev) => ({
        version: CLEAN_START_VERSION,
        schemaTag: CLEAN_START_SCHEMA_TAG,
        items: migrateItems(parsed.items!, nextPaid, nextPaymentMethods),
        categories: migrateCategories(parsed.categories),
        paymentMethods: nextPaymentMethods,
        paidRecords: nextPaid,
        settings: parsed.settings
          ? {
              ...migrateSettings(parsed.settings),
              // Keep current device's local appLock configuration untouched on restore
              appLock: migrateAppLockSettings(prev.settings.appLock),
              onboardingCompleted: true,
            }
          : prev.settings,
      }));
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    state,
    completedInstallmentName,
    dismissCompletedInstallment,
    addItem,
    updateItem,
    deleteItem,
    togglePause,
    togglePaid,
    addCategory,
    updateCategory,
    deleteCategory,
    reorderCategories,
    addPaymentMethod,
    updatePaymentMethod,
    deletePaymentMethod,
    updateSettings,
    updateAppLockSettings,
    applyOnlineExchangeRates,
    updateManualCurrencyRate,
    resetExchangeRates,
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

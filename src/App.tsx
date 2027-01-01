import { useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { AddEditSheet } from './components/AddEditSheet';
import { AppLockScreen } from './components/AppLockScreen';
import { BottomNav } from './components/BottomNav';
import { CategoriesShelfScreen } from './components/CategoriesShelfScreen';
import { HomeCalendarScreen } from './components/HomeCalendarScreen';
import { OnboardingScreen } from './components/OnboardingScreen';
import { PdfExportModal } from './components/PdfExportModal';
import { SettingsScreen } from './components/SettingsScreen';
import { SpendingInsightsScreen } from './components/SpendingInsightsScreen';
import { UpdateModal } from './components/UpdateModal';
import { useAppStore } from './store/useAppStore';
import type { SubscriptionItem, TabId } from './types';
import { migrateAppLockSettings } from './utils/appLock';
import { isItemPaidInMonth } from './utils/calculations';
import { hapticLight, hapticSelection } from './utils/haptics';
import { getTranslations } from './utils/i18n';
import { AppIcon } from './components/AppIcon';
import {
  checkForAppUpdate,
  dismissUpdateVersion,
  getDismissedUpdateVersion,
  type UpdateCheckResult,
} from './utils/updateChecker';

export function App() {
  const {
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
    exportBackup,
    importBackup,
    clearAll,
  } = useAppStore();

  const appLock = migrateAppLockSettings(state.settings.appLock);
  const [isLocked, setIsLocked] = useState<boolean>(() => Boolean(appLock.enabled && appLock.pinHash));
  const backgroundedAtRef = useRef<number | null>(null);
  const appLockRef = useRef(appLock);
  useEffect(() => {
    appLockRef.current = appLock;
  }, [appLock]);

  const [activeTab, setActiveTab] = useState<TabId>(
    () => state.settings.defaultTab || 'calendar'
  );
  const [tabDirection, setTabDirection] = useState<'forward' | 'backward' | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [editingItem, setEditingItem] = useState<SubscriptionItem | null>(null);
  const [renewMode, setRenewMode] = useState(false);
  const [sheetDefaultCategory, setSheetDefaultCategory] = useState<string | undefined>(
    undefined
  );
  const [availableUpdate, setAvailableUpdate] = useState<UpdateCheckResult | null>(null);

  useEffect(() => {
    if (!completedInstallmentName) return;
    const timer = window.setTimeout(() => {
      dismissCompletedInstallment();
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [completedInstallmentName, dismissCompletedInstallment]);

  const backStateRef = useRef({
    isLocked,
    pdfModalOpen,
    sheetOpen,
    selectedDay,
    activeTab,
    updateModalOpen: Boolean(availableUpdate),
    onboardingCompleted: Boolean(state.settings.onboardingCompleted),
  });
  backStateRef.current = {
    isLocked,
    pdfModalOpen,
    sheetOpen,
    selectedDay,
    activeTab,
    updateModalOpen: Boolean(availableUpdate),
    onboardingCompleted: Boolean(state.settings.onboardingCompleted),
  };

  // Auto-lock lifecycle: listens to native appStateChange & Web visibilitychange with lock-delay
  useEffect(() => {
    const handleBackground = () => {
      const cfg = appLockRef.current;
      if (!cfg.enabled || !cfg.pinHash) return;
      if (cfg.delaySeconds === 0) {
        setIsLocked(true);
        backgroundedAtRef.current = null;
      } else if (backgroundedAtRef.current === null) {
        backgroundedAtRef.current = Date.now();
      }
    };

    const handleForeground = () => {
      const cfg = appLockRef.current;
      if (!cfg.enabled || !cfg.pinHash) {
        backgroundedAtRef.current = null;
        return;
      }
      if (backgroundedAtRef.current !== null) {
        const elapsedMs = Date.now() - backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        if (elapsedMs >= cfg.delaySeconds * 1000) {
          setIsLocked(true);
        }
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBackground();
      } else if (document.visibilityState === 'visible') {
        handleForeground();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);

    let stateHandle: { remove: () => Promise<void> } | null = null;
    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          handleForeground();
        } else {
          handleBackground();
        }
      }).then((h) => {
        stateHandle = h;
      });
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      stateHandle?.remove().catch(() => {});
    };
  }, []);

  // Gentle background check for newer GitHub Releases (silent when offline or unconfigured)
  useEffect(() => {
    if (!state.settings.onboardingCompleted) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      checkForAppUpdate()
        .then((res) => {
          if (cancelled || res.status !== 'update-available' || !res.latestVersion) return;
          if (getDismissedUpdateVersion() === res.latestVersion) return;
          setAvailableUpdate(res);
        })
        .catch(() => {});
    }, 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [state.settings.onboardingCompleted]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: { remove: () => Promise<void> } | null = null;

    CapApp.addListener('backButton', () => {
      const cur = backStateRef.current;
      if (cur.isLocked || !cur.onboardingCompleted) {
        CapApp.exitApp().catch(() => {});
        return;
      }
      if (cur.updateModalOpen) {
        setAvailableUpdate(null);
        return;
      }
      if (cur.pdfModalOpen) {
        setPdfModalOpen(false);
        return;
      }
      if (cur.sheetOpen) {
        setSheetOpen(false);
        return;
      }
      if (cur.selectedDay !== null) {
        setSelectedDay(null);
        return;
      }
      if (cur.activeTab !== 'calendar') {
        setActiveTab('calendar');
        return;
      }
      CapApp.exitApp().catch(() => {});
    }).then((h) => {
      handle = h;
    });

    return () => {
      handle?.remove().catch(() => {});
    };
  }, []);

  // Deep-link handling for Android Home Screen Widgets: rema://add, rema://insights, rema://home
  useEffect(() => {
    const handleDeepLink = (rawUrl?: string | null) => {
      if (!rawUrl || !rawUrl.toLowerCase().startsWith('rema://')) return;
      const route = rawUrl
        .slice('rema://'.length)
        .split(/[/?#]/)[0]
        .toLowerCase();

      if (!backStateRef.current.onboardingCompleted) {
        completeOnboarding();
      }

      if (route === 'add') {
        setPdfModalOpen(false);
        setSelectedDay(null);
        setEditingItem(null);
        setSheetDefaultCategory(undefined);
        setSheetOpen(true);
      } else if (route === 'insights') {
        setPdfModalOpen(false);
        setSheetOpen(false);
        setSelectedDay(null);
        setActiveTab('insights');
      } else if (route === 'categories') {
        setPdfModalOpen(false);
        setSheetOpen(false);
        setSelectedDay(null);
        setActiveTab('categories');
      } else if (route === 'home' || route === 'calendar' || route === '') {
        setPdfModalOpen(false);
        setSheetOpen(false);
        setSelectedDay(null);
        setActiveTab('calendar');
      }
    };

    if (!Capacitor.isNativePlatform()) return;

    let urlHandle: { remove: () => Promise<void> } | null = null;
    CapApp.addListener('appUrlOpen', ({ url }) => {
      handleDeepLink(url);
    }).then((h) => {
      urlHandle = h;
    });

    CapApp.getLaunchUrl()
      .then((launch) => {
        if (launch?.url) {
          handleDeepLink(launch.url);
        }
      })
      .catch(() => {});

    return () => {
      urlHandle?.remove().catch(() => {});
    };
  }, [completeOnboarding]);

  const now = new Date();
  const currentY = now.getFullYear();
  const currentM0 = now.getMonth();

  const openAddSheet = (defaultCatId?: string) => {
    hapticLight();
    setEditingItem(null);
    setRenewMode(false);
    setSheetDefaultCategory(defaultCatId);
    setSheetOpen(true);
  };

  const openEditSheet = (item: SubscriptionItem) => {
    hapticLight();
    setEditingItem(item);
    setRenewMode(false);
    setSheetDefaultCategory(item.categoryId);
    setSheetOpen(true);
  };

  const openRenewSheet = (item: SubscriptionItem) => {
    hapticLight();
    setEditingItem(item);
    setRenewMode(true);
    setSheetDefaultCategory(item.categoryId);
    setSheetOpen(true);
  };

  const handleSaveItem = (
    data: Omit<SubscriptionItem, 'id' | 'createdAt'>,
    existingId?: string
  ): boolean => {
    if (existingId) {
      updateItem(existingId, data);
      return true;
    }
    return addItem(data) !== null;
  };

  const handleQuickToggleTheme = () => {
    hapticLight();
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    updateSettings({ theme: isCurrentlyDark ? 'light' : 'dark' });
  };

  const handleSelectTab = (tab: TabId) => {
    if (tab !== activeTab) {
      const order: TabId[] = ['calendar', 'categories', 'insights', 'settings'];
      const curIdx = order.indexOf(activeTab);
      const nextIdx = order.indexOf(tab);
      setTabDirection(nextIdx >= curIdx ? 'forward' : 'backward');
      hapticSelection();
      setActiveTab(tab);
    }
  };

  if (isLocked && appLock.enabled && appLock.pinHash) {
    return (
      <AppLockScreen
        mode="unlock"
        lang={state.settings.language}
        expectedPinHash={appLock.pinHash}
        biometricEnabled={appLock.biometricEnabled}
        onUnlocked={() => setIsLocked(false)}
      />
    );
  }

  if (!state.settings.onboardingCompleted) {
    return (
      <OnboardingScreen
        lang={state.settings.language}
        onToggleLanguage={(language) => updateSettings({ language })}
        onGetStarted={completeOnboarding}
      />
    );
  }

  const t = getTranslations(state.settings.language);

  return (
    <div className="min-h-screen overflow-x-clip bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface transition-colors duration-200">
      {completedInstallmentName && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2.5rem)] max-w-md animate-popover-enter"
        >
          <div className="flex items-center justify-between gap-2.5 px-4 py-3 rounded-2xl accent-pill shadow-lg dark:shadow-none border border-black/5 dark:border-dark-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <AppIcon name="check_circle" size={18} />
              <span className="font-label text-[12px] font-semibold leading-snug">
                {t.installmentCompletedToast(completedInstallmentName)}
              </span>
            </div>
            <button
              type="button"
              onClick={dismissCompletedInstallment}
              aria-label={t.close}
              className="w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 opacity-80 hover:opacity-100"
            >
              <AppIcon name="close" size={14} />
            </button>
          </div>
        </div>
      )}

      <div
        key={activeTab}
        className={
          tabDirection === 'forward'
            ? 'animate-slide-forward'
            : tabDirection === 'backward'
            ? 'animate-slide-backward'
            : ''
        }
      >
        {activeTab === 'calendar' && (
          <HomeCalendarScreen
            items={state.items}
            categories={state.categories}
            paymentMethods={state.paymentMethods}
            paidRecords={state.paidRecords}
            lang={state.settings.language}
            currency={state.settings.currency}
            usdToSarRate={state.settings.usdToSarRate}
            customRates={state.settings.customRates}
            weekStartsOnSunday={state.settings.weekStartsOnSunday}
            theme={state.settings.theme}
            onQuickToggleTheme={handleQuickToggleTheme}
            onEditItem={openEditSheet}
            onRenewItem={openRenewSheet}
            onTogglePaid={togglePaid}
            onTogglePause={togglePause}
            onAddClick={() => openAddSheet()}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
          />
        )}

        {activeTab === 'categories' && (
          <CategoriesShelfScreen
            items={state.items}
            categories={state.categories}
            selectedCategoryId={state.settings.lastSelectedCategoryId}
            onSelectCategory={(catId) =>
              updateSettings({ lastSelectedCategoryId: catId })
            }
            onReorderCategories={reorderCategories}
            paidRecords={state.paidRecords}
            lang={state.settings.language}
            currency={state.settings.currency}
            usdToSarRate={state.settings.usdToSarRate}
            customRates={state.settings.customRates}
            onEditItem={openEditSheet}
            onRenewItem={openRenewSheet}
            onAddItemInCategory={(catId) => openAddSheet(catId)}
            onAddCategory={addCategory}
            onTogglePaid={togglePaid}
            onTogglePause={togglePause}
          />
        )}

        {activeTab === 'insights' && (
          <SpendingInsightsScreen
            items={state.items}
            categories={state.categories}
            paymentMethods={state.paymentMethods}
            paidRecords={state.paidRecords}
            lang={state.settings.language}
            currency={state.settings.currency}
            usdToSarRate={state.settings.usdToSarRate}
            customRates={state.settings.customRates}
            monthlyBudget={state.settings.monthlyBudget}
            onEditItem={openEditSheet}
            onOpenPdfExport={() => {
              hapticLight();
              setPdfModalOpen(true);
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsScreen
            state={state}
            settings={state.settings}
            categories={state.categories}
            paymentMethods={state.paymentMethods}
            itemCount={state.items.length}
            onUpdateSettings={updateSettings}
            onUpdateAppLock={updateAppLockSettings}
            onApplyOnlineRates={applyOnlineExchangeRates}
            onUpdateManualRate={updateManualCurrencyRate}
            onResetRates={resetExchangeRates}
            onUpdateSoundSettings={updateSoundSettings}
            onUpdateExternalSound={updateExternalSound}
            onRestoreDefaultSounds={restoreDefaultSounds}
            onUpdateWidgetSettings={updateWidgetSettings}
            onRefreshWidgets={refreshWidgetsNow}
            onAddCategory={addCategory}
            onUpdateCategory={updateCategory}
            onDeleteCategory={deleteCategory}
            onReorderCategories={reorderCategories}
            onAddPaymentMethod={addPaymentMethod}
            onUpdatePaymentMethod={updatePaymentMethod}
            onDeletePaymentMethod={deletePaymentMethod}
            onExportBackup={exportBackup}
            onImportBackup={importBackup}
            onClearAll={clearAll}
            onOpenAbout={reopenOnboarding}
            onOpenPdfExport={() => {
              hapticLight();
              setPdfModalOpen(true);
            }}
            onUpdateAvailable={(update) => setAvailableUpdate(update)}
          />
        )}
      </div>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onAddClick={() => openAddSheet()}
        lang={state.settings.language}
      />

      <AddEditSheet
        isOpen={sheetOpen}
        editingItem={editingItem}
        renewMode={renewMode}
        defaultCategoryId={sheetDefaultCategory}
        categories={state.categories}
        paymentMethods={state.paymentMethods}
        lang={state.settings.language}
        currency={state.settings.currency}
        usdToSarRate={state.settings.usdToSarRate}
        customRates={state.settings.customRates}
        isPaidCurrentMonth={
          editingItem
            ? isItemPaidInMonth(state.paidRecords, editingItem.id, currentY, currentM0)
            : false
        }
        onClose={() => {
          setSheetOpen(false);
          setRenewMode(false);
        }}
        onSave={handleSaveItem}
        onAddPaymentMethod={addPaymentMethod}
        onDelete={deleteItem}
        onTogglePaidCurrentMonth={(id) => togglePaid(id, currentY, currentM0)}
      />

      <PdfExportModal
        isOpen={pdfModalOpen}
        items={state.items}
        categories={state.categories}
        paymentMethods={state.paymentMethods}
        paidRecords={state.paidRecords}
        settings={state.settings}
        onClose={() => setPdfModalOpen(false)}
      />

      <UpdateModal
        update={availableUpdate}
        lang={state.settings.language}
        onDismiss={(rememberVersion) => {
          if (rememberVersion && availableUpdate?.latestVersion) {
            dismissUpdateVersion(availableUpdate.latestVersion);
          }
          setAvailableUpdate(null);
        }}
      />
    </div>
  );
}

export default App;

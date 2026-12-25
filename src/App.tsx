import { useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { AddEditSheet } from './components/AddEditSheet';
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
import { isItemPaidInMonth } from './utils/calculations';
import { hapticLight } from './utils/haptics';
import {
  checkForAppUpdate,
  dismissUpdateVersion,
  getDismissedUpdateVersion,
  type UpdateCheckResult,
} from './utils/updateChecker';

export function App() {
  const {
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
    exportBackup,
    importBackup,
    clearAll,
  } = useAppStore();

  const [activeTab, setActiveTab] = useState<TabId>(
    () => state.settings.defaultTab || 'calendar'
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [editingItem, setEditingItem] = useState<SubscriptionItem | null>(null);
  const [sheetDefaultCategory, setSheetDefaultCategory] = useState<string | undefined>(
    undefined
  );
  const [availableUpdate, setAvailableUpdate] = useState<UpdateCheckResult | null>(null);

  const backStateRef = useRef({
    pdfModalOpen,
    sheetOpen,
    selectedDay,
    activeTab,
    updateModalOpen: Boolean(availableUpdate),
    onboardingCompleted: Boolean(state.settings.onboardingCompleted),
  });
  backStateRef.current = {
    pdfModalOpen,
    sheetOpen,
    selectedDay,
    activeTab,
    updateModalOpen: Boolean(availableUpdate),
    onboardingCompleted: Boolean(state.settings.onboardingCompleted),
  };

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
      if (!cur.onboardingCompleted) {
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
    setSheetDefaultCategory(defaultCatId);
    setSheetOpen(true);
  };

  const openEditSheet = (item: SubscriptionItem) => {
    hapticLight();
    setEditingItem(item);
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
      hapticLight();
      setActiveTab(tab);
    }
  };

  if (!state.settings.onboardingCompleted) {
    return (
      <OnboardingScreen
        lang={state.settings.language}
        onToggleLanguage={(language) => updateSettings({ language })}
        onGetStarted={completeOnboarding}
      />
    );
  }

  return (
    <div className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface transition-colors duration-200">
      {activeTab === 'calendar' && (
        <HomeCalendarScreen
          items={state.items}
          paidRecords={state.paidRecords}
          lang={state.settings.language}
          currency={state.settings.currency}
          usdToSarRate={state.settings.usdToSarRate}
          customRates={state.settings.customRates}
          weekStartsOnSunday={state.settings.weekStartsOnSunday}
          theme={state.settings.theme}
          onQuickToggleTheme={handleQuickToggleTheme}
          onEditItem={openEditSheet}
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
          paidRecords={state.paidRecords}
          lang={state.settings.language}
          currency={state.settings.currency}
          usdToSarRate={state.settings.usdToSarRate}
          customRates={state.settings.customRates}
          onEditItem={openEditSheet}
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
          itemCount={state.items.length}
          onUpdateSettings={updateSettings}
          onUpdateSoundSettings={updateSoundSettings}
          onUpdateExternalSound={updateExternalSound}
          onRestoreDefaultSounds={restoreDefaultSounds}
          onUpdateWidgetSettings={updateWidgetSettings}
          onRefreshWidgets={refreshWidgetsNow}
          onAddCategory={addCategory}
          onUpdateCategory={updateCategory}
          onDeleteCategory={deleteCategory}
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

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onAddClick={() => openAddSheet()}
        lang={state.settings.language}
      />

      <AddEditSheet
        isOpen={sheetOpen}
        editingItem={editingItem}
        defaultCategoryId={sheetDefaultCategory}
        categories={state.categories}
        lang={state.settings.language}
        currency={state.settings.currency}
        usdToSarRate={state.settings.usdToSarRate}
        customRates={state.settings.customRates}
        isPaidCurrentMonth={
          editingItem
            ? isItemPaidInMonth(state.paidRecords, editingItem.id, currentY, currentM0)
            : false
        }
        onClose={() => setSheetOpen(false)}
        onSave={handleSaveItem}
        onDelete={deleteItem}
        onTogglePaidCurrentMonth={(id) => togglePaid(id, currentY, currentM0)}
      />

      <PdfExportModal
        isOpen={pdfModalOpen}
        items={state.items}
        categories={state.categories}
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

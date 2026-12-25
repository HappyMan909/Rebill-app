import React from 'react';
import { BarChart3, Calendar, LayoutGrid, Plus, Settings } from 'lucide-react';
import type { Language, TabId } from '../types';
import { getTranslations } from '../utils/i18n';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onAddClick: () => void;
  lang: Language;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  onAddClick,
  lang,
}) => {
  const t = getTranslations(lang);

  const renderTab = (
    id: TabId,
    IconComponent: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>,
    label: string
  ) => {
    const isActive = activeTab === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => onSelectTab(id)}
        aria-current={isActive ? 'page' : undefined}
        className={`flex flex-col items-center justify-center h-12 px-1.5 rounded-full transition-all duration-state-change ease-state-change min-w-0 ${
          isActive
            ? 'accent-pill'
            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
        }`}
      >
        <span className="inline-flex items-center justify-center w-5 h-5 shrink-0">
          <IconComponent size={19} strokeWidth={isActive ? 2.25 : 1.9} className="block" />
        </span>
        <span className="font-label text-[10.5px] leading-[13px] font-semibold truncate max-w-full mt-0.5">
          {label}
        </span>
      </button>
    );
  };

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-safe-nav left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-24px)] max-w-[396px] rounded-full bg-light-surface-container-lowest/95 dark:bg-dark-nav/95 backdrop-blur-md shadow-rema-nav dark:shadow-rema-nav-dark border border-light-outline-variant/75 dark:border-dark-border px-2 py-1.5 grid grid-cols-[1fr_1fr_auto_1fr_1fr] items-center gap-1 transition-colors duration-200"
    >
      {renderTab('calendar', Calendar, t.navCalendar)}
      {renderTab('categories', LayoutGrid, t.navCategories)}

      <button
        type="button"
        onClick={onAddClick}
        aria-label={t.addSubscription}
        className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] shadow-md mx-1 shrink-0 transition-transform duration-state-change ease-state-change active:scale-95 hover:bg-light-primary-container dark:hover:bg-white"
      >
        <Plus size={24} strokeWidth={2.4} className="block" aria-hidden="true" />
      </button>

      {renderTab('insights', BarChart3, t.navInsights)}
      {renderTab('settings', Settings, t.navSettings)}
    </nav>
  );
};

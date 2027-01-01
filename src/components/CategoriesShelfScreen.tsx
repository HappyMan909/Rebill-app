import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_COLOR_KEYS, getCategoryTheme } from '../data/palette';
import type {
  Category,
  CategoryColorKey,
  Language,
  PaidRecords,
  SubscriptionItem,
} from '../types';
import {
  calculateMonthlyEquivalent,
  getEffectiveEndDate,
  getEffectiveStartDate,
  getItemDisplayAmount,
  getPrepaidDaysRemaining,
  isInstallmentCycle,
  isItemActive,
  isItemPaidInMonth,
  isPrepaidCycle,
  parseIsoDate,
} from '../utils/calculations';
import { hapticLight, hapticSelection, hapticSuccess } from '../utils/haptics';
import {
  formatDayMonth,
  formatFullDate,
  formatMoney,
  getCycleLabel,
  getDefaultCategoryName,
  getTranslations,
  isRtlLanguage,
} from '../utils/i18n';
import { useScrollLock } from '../utils/useScrollLock';
import {
  AppIcon,
  CATEGORY_ICON_OPTIONS,
  extractLastGrapheme,
  isKnownIconName,
} from './AppIcon';
import { BrandLogo } from './BrandLogo';
import { GpuProgressBar } from './GpuProgressBar';
import { PausedSection } from './PausedSection';

interface CategoriesShelfScreenProps {
  items: SubscriptionItem[];
  categories: Category[];
  selectedCategoryId?: string;
  onSelectCategory: (categoryId: string) => void;
  onReorderCategories: (fromIndex: number, toIndex: number) => void;
  paidRecords: PaidRecords;
  lang: Language;
  currency: string;
  usdToSarRate: number;
  customRates?: Record<string, number>;
  onEditItem: (item: SubscriptionItem) => void;
  onRenewItem: (item: SubscriptionItem) => void;
  onAddItemInCategory: (categoryId: string) => void;
  onAddCategory: (cat: Omit<Category, 'id'>) => Category;
  onTogglePaid: (itemId: string, year: number, month0: number) => void;
  onTogglePause: (itemId: string) => void;
}

export const CategoriesShelfScreen: React.FC<CategoriesShelfScreenProps> = ({
  items,
  categories,
  selectedCategoryId,
  onSelectCategory,
  onReorderCategories,
  paidRecords,
  lang,
  currency,
  usdToSarRate,
  customRates,
  onEditItem,
  onRenewItem,
  onAddItemInCategory,
  onAddCategory,
  onTogglePaid,
  onTogglePause,
}) => {
  const t = getTranslations(lang);
  const isRtl = isRtlLanguage(lang);
  const now = new Date();
  const currentY = now.getFullYear();
  const currentM0 = now.getMonth();

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [reorderMode, setReorderMode] = useState(false);
  const [showAddCatModal, setShowAddCatModal] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [catNavDir, setCatNavDir] = useState<'forward' | 'backward' | null>(null);
  const [justPaidIds, setJustPaidIds] = useState<Record<string, boolean>>({});
  const paidTimersRef = useRef<Record<string, number>>({});
  const customEmojiInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timers = paidTimersRef.current;
    return () => {
      for (const timerId of Object.values(timers)) {
        window.clearTimeout(timerId);
      }
    };
  }, []);

  const handleTogglePaidWithFeedback = (itemId: string, currentlyPaid: boolean) => {
    if (currentlyPaid) {
      hapticLight();
    } else {
      hapticSuccess();
      setJustPaidIds((prev) => ({ ...prev, [itemId]: true }));
      if (paidTimersRef.current[itemId]) {
        window.clearTimeout(paidTimersRef.current[itemId]);
      }
      paidTimersRef.current[itemId] = window.setTimeout(() => {
        setJustPaidIds((prev) => {
          const next = { ...prev };
          delete next[itemId];
          return next;
        });
        delete paidTimersRef.current[itemId];
      }, 320);
    }
    onTogglePaid(itemId, currentY, currentM0);
  };

  useScrollLock(showAddCatModal);

  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<CategoryColorKey>('sky');
  const [newIcon, setNewIcon] = useState('home');

  const activeCategory =
    categories.find((c) => c.id === selectedCategoryId) || categories[0];

  const categorySummaries = useMemo(() => {
    return categories.map((cat) => {
      const catItems = items.filter((it) => it.categoryId === cat.id && isItemActive(it));
      const monthlyTotal = catItems.reduce(
        (sum, it) => sum + calculateMonthlyEquivalent(it, currency, usdToSarRate, customRates),
        0
      );
      return {
        category: cat,
        items: catItems,
        monthlyTotal,
      };
    });
  }, [categories, items, currency, usdToSarRate, customRates]);

  const displayedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return items.filter(
        (it) =>
          isItemActive(it) &&
          (it.name.toLowerCase().includes(q) ||
            (it.website && it.website.toLowerCase().includes(q)) ||
            (it.notes && it.notes.toLowerCase().includes(q)))
      );
    }
    return items.filter(
      (it) => it.categoryId === activeCategory?.id && isItemActive(it)
    );
  }, [items, activeCategory, searchQuery]);

  const pausedItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return items.filter(
        (it) => !isItemActive(it) && it.name.toLowerCase().includes(q)
      );
    }
    return items.filter((it) => !isItemActive(it));
  }, [items, searchQuery]);

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newName.trim();
    if (!cleaned) return;

    const created = onAddCategory({
      nameAr: cleaned,
      nameEn: cleaned,
      color: newColor,
      icon: newIcon,
    });
    onSelectCategory(created.id);
    setNewName('');
    setShowAddCatModal(false);
  };

  return (
    <div className="min-h-screen max-w-md mx-auto px-5 pt-safe-top pb-safe-nav flex flex-col gap-5">
      {/* Clean Aligned Header */}
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface">
          {t.categoriesTitle}
        </h1>
        <div className="flex items-center gap-1.5 shrink-0">
          {categories.length > 1 && (
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setReorderMode((v) => !v);
              }}
              aria-label={reorderMode ? t.doneReordering : t.reorderCategories}
              className={`inline-flex items-center gap-1 h-10 px-3 rounded-full border font-label text-label-sm press-scale ${
                reorderMode
                  ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-dark-on-surface dark:text-dark-surface dark:border-dark-on-surface'
                  : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none'
              }`}
            >
              <AppIcon name={reorderMode ? 'check' : 'swap_vert'} size={16} />
              <span>{reorderMode ? t.doneReordering : t.reorderCategories}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setReorderMode(false);
              setShowAddCatModal(true);
            }}
            aria-label={t.addCategory}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-border font-label text-label-sm shadow-rema-card dark:shadow-none press-scale hover:bg-light-surface-container-low dark:hover:bg-dark-card-low"
          >
            <AppIcon name="create_new_folder" size={17} />
            <span>{t.addCategory}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setSearchOpen((v) => !v);
              if (searchOpen) setSearchQuery('');
            }}
            aria-label={t.searchPlaceholder}
            className={`inline-flex items-center justify-center w-10 h-10 rounded-full border press-scale ${
              searchOpen
                ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-dark-on-surface dark:text-dark-surface dark:border-dark-on-surface'
                : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none'
            }`}
          >
            <AppIcon name={searchOpen ? 'close' : 'search'} size={18} />
          </button>
        </div>
      </header>

      {/* Instant Search Bar */}
      {searchOpen && (
        <div className="-mt-2 animate-popover-enter">
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border focus-within:border-light-primary dark:focus-within:border-dark-on-surface shadow-rema-card dark:shadow-none">
            <AppIcon
              name="search"
              size={18}
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              autoFocus
              className="w-full bg-transparent border-none focus:ring-0 p-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant"
            />
          </div>
        </div>
      )}

      {/* Harmonized 2-Column Bento Grid of Category Cards (AMOLED #111111 / Light #FFFFFF + Tinted Accents) */}
      <section aria-label={t.categoriesTitle} className="grid grid-cols-2 gap-3">
        {categorySummaries.map(({ category, items: catItems, monthlyTotal }, index) => {
          const theme = getCategoryTheme(category.color);
          const isSelected = category.id === activeCategory?.id && !searchQuery.trim();
          const title = getDefaultCategoryName(
            category.id,
            category.nameAr,
            category.nameEn,
            lang
          );
          const canMovePrev = index > 0;
          const canMoveNext = index < categorySummaries.length - 1;

          return (
            <div
              key={category.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                if (reorderMode) return;
                const curIdx = categories.findIndex((c) => c.id === activeCategory?.id);
                if (curIdx >= 0 && curIdx !== index) {
                  setCatNavDir(index > curIdx ? 'forward' : 'backward');
                }
                hapticSelection();
                onSelectCategory(category.id);
                setSearchQuery('');
              }}
              onKeyDown={(e) => {
                if (reorderMode) return;
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  const curIdx = categories.findIndex((c) => c.id === activeCategory?.id);
                  if (curIdx >= 0 && curIdx !== index) {
                    setCatNavDir(index > curIdx ? 'forward' : 'backward');
                  }
                  hapticSelection();
                  onSelectCategory(category.id);
                  setSearchQuery('');
                }
              }}
              className={`rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-4 flex flex-col justify-between min-h-[172px] text-start border shadow-rema-card dark:shadow-none ${
                reorderMode
                  ? 'border-dashed border-light-outline dark:border-[#3A3A40]'
                  : isSelected
                  ? `${theme.activeBorder} ring-2 ${theme.activeRing} cursor-pointer press-card`
                  : 'border-light-outline-variant dark:border-dark-border hover:border-light-outline dark:hover:border-[#323236] cursor-pointer press-card'
              }`}
            >
              <div className="flex items-start justify-between gap-2 w-full">
                <div className="min-w-0 flex flex-col gap-0.5">
                  <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface line-clamp-2">
                    {title}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {t.itemsCount(catItems.length)}
                  </p>
                </div>
                <span
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center shrink-0 border ${theme.badgeBg} ${theme.badgeText} ${theme.badgeBorder}`}
                >
                  <AppIcon name={category.icon} size={18} />
                </span>
              </div>

              {reorderMode ? (
                <div className="flex items-center justify-between gap-2 mt-4 pt-2.5 border-t border-light-outline-variant/70 dark:border-dark-outline-variant">
                  <span className="font-mono text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    #{index + 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!canMovePrev}
                      onClick={(e) => {
                        e.stopPropagation();
                        hapticLight();
                        onReorderCategories(index, index - 1);
                      }}
                      aria-label="Move category earlier"
                      className="w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface disabled:opacity-30 active:scale-90 transition-transform"
                    >
                      <AppIcon name={isRtl ? 'chevron_right' : 'chevron_left'} size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={!canMoveNext}
                      onClick={(e) => {
                        e.stopPropagation();
                        hapticLight();
                        onReorderCategories(index, index + 1);
                      }}
                      aria-label="Move category later"
                      className="w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface disabled:opacity-30 active:scale-90 transition-transform"
                    >
                      <AppIcon name={isRtl ? 'chevron_left' : 'chevron_right'} size={16} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3 mt-3 w-full">
                  {catItems.length > 0 ? (
                    <div
                      className="flex -space-x-2 rtl:space-x-reverse items-center"
                      aria-hidden="true"
                    >
                      {catItems.slice(0, 3).map((it) => (
                        <div
                          key={it.id}
                          className="rounded-full border-2 border-light-surface-container-lowest dark:border-dark-card"
                        >
                          <BrandLogo
                            name={it.name}
                            website={it.website}
                            logoMode={it.logoMode}
                            brandColor={it.brandColor}
                            brandTextColor={it.brandTextColor}
                            brandShort={it.brandShort}
                            customBadge={it.customBadge}
                            size="xs"
                            shape="circle"
                          />
                        </div>
                      ))}
                      {catItems.length > 3 && (
                        <span className="w-7 h-7 rounded-full bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center justify-center font-num text-[10px] font-bold border border-light-outline-variant dark:border-dark-border tabular-nums">
                          +{catItems.length - 3}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="h-7 flex items-center">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-label text-[10.5px] font-semibold ${theme.badgeBg} ${theme.badgeText}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${theme.swatchBg}`} />
                        <span>{t.itemsCount(0)}</span>
                      </span>
                    </div>
                  )}

                  <div className="w-full pt-2.5 border-t border-light-outline-variant/70 dark:border-dark-outline-variant">
                    <p className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {t.monthlyTotal}
                    </p>
                    <p className="font-headline font-num text-[17px] leading-[22px] font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums mt-0.5 whitespace-nowrap">
                      {formatMoney(monthlyTotal, currency, lang)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Active Category Items List */}
      <section className="flex flex-col gap-3">
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {activeCategory && !searchQuery.trim() && (
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  getCategoryTheme(activeCategory.color).swatchBg
                }`}
              />
            )}
            <h2 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface truncate">
              {searchQuery.trim()
                ? `"${searchQuery.trim()}"`
                : activeCategory
                ? getDefaultCategoryName(
                    activeCategory.id,
                    activeCategory.nameAr,
                    activeCategory.nameEn,
                    lang
                  )
                : ''}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.itemsCount(displayedItems.length)}
            </span>
            {activeCategory && !searchQuery.trim() && (
              <button
                type="button"
                onClick={() => onAddItemInCategory(activeCategory.id)}
                className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface inline-flex items-center justify-center press-scale"
                aria-label={t.addToCategory}
              >
                <AppIcon name="add" size={17} strokeWidth={2.4} />
              </button>
            )}
          </div>
        </header>

        <div
          key={searchQuery.trim() ? 'search-results' : activeCategory?.id || 'none'}
          className={
            catNavDir === 'forward'
              ? 'animate-slide-forward'
              : catNavDir === 'backward'
              ? 'animate-slide-backward'
              : ''
          }
        >
        {displayedItems.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-6 text-center border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none flex flex-col items-center gap-3">
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.noItemsInCategory}
            </p>
            {activeCategory && !searchQuery.trim() && (
              <button
                type="button"
                onClick={() => onAddItemInCategory(activeCategory.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface font-label text-label-md press-scale"
              >
                <AppIcon name="add" size={17} strokeWidth={2.4} />
                <span>{t.addToCategory}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card p-2 shadow-rema-card dark:shadow-none border border-light-outline-variant dark:border-dark-border flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant">
            {displayedItems.map((item) => {
              const { year, month0, day } = parseIsoDate(item.renewalDate);
              const isPrepaid = isPrepaidCycle(item.cycle);
              const isInst = isInstallmentCycle(item.cycle);
              const isPaid = !isPrepaid && isItemPaidInMonth(paidRecords, item.id, currentY, currentM0);
              const amountInfo = getItemDisplayAmount(
                item,
                currency,
                usdToSarRate,
                customRates
              );
              const isExpanded = expandedRowId === item.id;
              const prepaidDays = isPrepaid ? getPrepaidDaysRemaining(item) : 0;
              const endIso = isPrepaid ? getEffectiveEndDate(item) : undefined;
              const startIso = isPrepaid ? getEffectiveStartDate(item) : undefined;
              const debtPct =
                isInst && item.totalDebtAmount && item.totalDebtAmount > 0
                  ? Math.min(
                      100,
                      Math.round(((item.paidDebtAmount || 0) / item.totalDebtAmount) * 100)
                    )
                  : null;

              const cyclePillClass =
                item.cycle === 'yearly' ||
                item.cycle === 'quarterly' ||
                item.cycle === 'semi_annual'
                  ? 'bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark'
                  : isPrepaid
                  ? 'bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark'
                  : isInst
                  ? 'bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark'
                  : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant';

              return (
                <div key={item.id} className="flex flex-col">
                  <div className="flex items-center justify-between p-2.5 sm:p-3 gap-2.5 hover:bg-light-surface-container-low/60 dark:hover:bg-dark-card-low/70 rounded-lg transition-colors">
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-start press-card rounded-lg"
                    >
                      <BrandLogo
                        name={item.name}
                        website={item.website}
                        logoMode={item.logoMode}
                        brandColor={item.brandColor}
                        brandTextColor={item.brandTextColor}
                        brandShort={item.brandShort}
                        customBadge={item.customBadge}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {item.name}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full font-label text-[10px] font-semibold ${cyclePillClass}`}
                          >
                            {getCycleLabel(item.cycle, lang)}
                          </span>
                          {isPrepaid && endIso ? (
                            <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {t.expiresOnLabel(formatFullDate(endIso, lang))} •{' '}
                              {prepaidDays <= 0
                                ? t.expiresTodayLabel
                                : t.daysLeftLabel(prepaidDays)}
                            </span>
                          ) : (
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {formatDayMonth(year, month0, day, lang)}
                            </span>
                          )}
                          {isInst &&
                            item.totalInstallments &&
                            item.totalInstallments > 0 && (
                              <span className="font-label text-[10px] text-coral-light dark:text-coral-dark bg-coral-tint-light dark:bg-coral-tint-dark px-2 py-0.5 rounded-full tabular-nums">
                                {t.installmentProgress(
                                  item.paidInstallments || 0,
                                  item.totalInstallments
                                )}
                              </span>
                            )}
                        </div>
                        {isPrepaid && startIso && (
                          <p className="font-label text-[10.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 tabular-nums">
                            {t.purchasedOnLabel(formatFullDate(startIso, lang))}
                          </p>
                        )}
                        {debtPct !== null && (
                          <div className="mt-1.5">
                            <GpuProgressBar
                              percent={debtPct}
                              isRtl={isRtl}
                              trackClassName="w-28 h-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-card-low"
                              fillClassName="bg-coral dark:bg-coral-dark"
                            />
                          </div>
                        )}
                      </div>
                    </button>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <div className="flex items-center gap-1.5">
                        {item.notes && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRowId((cur) => (cur === item.id ? null : item.id))
                            }
                            aria-label={t.notesLabel}
                            className={`w-6 h-6 rounded-full inline-flex items-center justify-center ${
                              isExpanded
                                ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
                                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          >
                            <AppIcon name="sticky_note_2" size={14} />
                          </button>
                        )}
                        <span className="font-title font-num text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                          {formatMoney(amountInfo.convertedAmount, currency, lang)}
                        </span>
                      </div>

                      {amountInfo.isConverted && (
                        <span className="font-num text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums -mt-0.5">
                          {formatMoney(
                            amountInfo.originalAmount,
                            amountInfo.originalCurrency,
                            lang
                          )}
                        </span>
                      )}

                      {isPrepaid ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full accent-pill font-label text-[10px] font-semibold">
                          <AppIcon name="check_circle" size={12} />
                          <span>{t.paid}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleTogglePaidWithFeedback(item.id, isPaid)}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold press-scale ${
                            isPaid
                              ? 'accent-pill'
                              : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-border'
                          }`}
                        >
                          <span
                            key={isPaid && justPaidIds[item.id] ? 'checked-anim' : 'steady'}
                            className={
                              isPaid && justPaidIds[item.id]
                                ? 'inline-flex items-center justify-center animate-check-reveal'
                                : 'inline-flex items-center justify-center'
                            }
                          >
                            <AppIcon
                              name={isPaid ? 'check_circle' : 'radio_button_unchecked'}
                              size={13}
                            />
                          </span>
                          <span>{isPaid ? t.paid : t.markPaid}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && item.notes && (
                    <div className="animate-popover-enter mx-3 mb-2.5 px-3 py-2 rounded-lg bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border">
                      <p className="font-body text-[12px] leading-[18px] text-light-on-surface dark:text-dark-on-surface">
                        {item.notes}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        </div>

        <PausedSection
          items={pausedItems}
          lang={lang}
          currency={currency}
          usdToSarRate={usdToSarRate}
          customRates={customRates}
          onEditItem={onEditItem}
          onResumeItem={onTogglePause}
          onRenewItem={onRenewItem}
        />
      </section>

      {/* Add Custom Category Modal */}
      {showAddCatModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] animate-backdrop-enter overscroll-none touch-none"
          onClick={() => setShowAddCatModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain touch-pan-y no-scrollbar rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-6 shadow-2xl dark:shadow-none border border-light-outline-variant dark:border-dark-border animate-sheet-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {t.newCategoryTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddCatModal(false)}
                className="w-9 h-9 rounded-full bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface"
              >
                <AppIcon name="close" size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="flex flex-col gap-4">
              <div>
                <label className="block font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5">
                  {t.categoryNameLabel}
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t.categoryNamePlaceholder}
                  required
                  className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus:border-light-primary dark:focus:border-dark-on-surface focus:ring-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface px-3.5 py-2.5"
                />
              </div>

              {/* Expanded 14-Color Harmonious Palette Picker (7x2 Grid) */}
              <div>
                <span className="block font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2.5">
                  {t.categoryColor}
                </span>
                <div className="grid grid-cols-7 gap-2.5 justify-items-center py-1">
                  {CATEGORY_COLOR_KEYS.map((key) => {
                    const token = getCategoryTheme(key);
                    const selected = newColor === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          hapticLight();
                          setNewColor(key);
                        }}
                        className={`w-9 h-9 rounded-full inline-flex items-center justify-center transition-transform shrink-0 ${token.swatchBg} ${
                          selected
                            ? 'ring-2 ring-light-primary dark:ring-dark-on-surface ring-offset-2 ring-offset-light-surface-container-lowest dark:ring-offset-dark-card scale-110'
                            : 'border border-black/10 dark:border-white/10 hover:scale-105'
                        }`}
                        aria-label={key}
                        aria-pressed={selected}
                      >
                        {selected && (
                          <AppIcon
                            name="check"
                            size={15}
                            strokeWidth={2.8}
                            className={token.checkText}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2">
                  {t.categoryIcon}
                </span>

                {/* Open Custom Emoji Keyboard Input */}
                <div className="flex items-center gap-2 mb-2.5">
                  <button
                    type="button"
                    onClick={() => customEmojiInputRef.current?.focus()}
                    className={`w-10 h-10 rounded-xl inline-flex items-center justify-center border shrink-0 transition-colors ${
                      !isKnownIconName(newIcon)
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface border-light-primary dark:border-dark-on-surface'
                        : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border'
                    }`}
                    aria-label={t.customEmojiLabel}
                  >
                    {!isKnownIconName(newIcon) ? (
                      <span className="text-lg leading-none">{newIcon}</span>
                    ) : (
                      <AppIcon name="smile_plus" size={18} />
                    )}
                  </button>
                  <input
                    ref={customEmojiInputRef}
                    type="text"
                    value={!isKnownIconName(newIcon) ? newIcon : ''}
                    onChange={(e) => {
                      const picked = extractLastGrapheme(e.target.value);
                      if (picked) setNewIcon(picked);
                    }}
                    placeholder={t.customEmojiPlaceholder}
                    aria-label={t.customEmojiLabel}
                    className="flex-1 min-w-0 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus:border-light-primary dark:focus:border-dark-on-surface focus:ring-0 font-body text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant px-3 py-2"
                  />
                </div>

                {/* Expanded 30-Icon Curated Grid */}
                <div className="grid grid-cols-6 gap-2 max-h-40 overflow-y-auto no-scrollbar p-0.5">
                  {CATEGORY_ICON_OPTIONS.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => {
                        hapticLight();
                        setNewIcon(icon);
                      }}
                      className={`h-10 rounded-xl inline-flex items-center justify-center border transition-colors ${
                        newIcon === icon
                          ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface border-light-primary dark:border-dark-on-surface'
                          : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border'
                      }`}
                    >
                      <AppIcon name={icon} size={18} />
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full mt-2 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface py-3.5 font-label text-label-lg shadow-sm dark:shadow-none press-scale"
              >
                {t.createCategory}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

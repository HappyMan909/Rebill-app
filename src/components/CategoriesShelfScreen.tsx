import React, { useMemo, useState } from 'react';
import { CATEGORY_THEME_MAP } from '../data/seed';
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
import { hapticLight } from '../utils/haptics';
import {
  formatDayMonth,
  formatFullDate,
  formatMoney,
  getCycleLabel,
  getDefaultCategoryName,
  getTranslations,
} from '../utils/i18n';
import { useScrollLock } from '../utils/useScrollLock';
import { AppIcon } from './AppIcon';
import { BrandLogo } from './BrandLogo';
import { PausedSection } from './PausedSection';

interface CategoriesShelfScreenProps {
  items: SubscriptionItem[];
  categories: Category[];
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

const CATEGORY_ICONS = [
  'sports_esports',
  'play_circle',
  'credit_score',
  'cloud_done',
  'home',
  'directions_car',
  'fitness_center',
  'school',
  'shopping_bag',
  'cell_tower',
  'local_cafe',
  'favorite',
];

const COLOR_KEYS: CategoryColorKey[] = ['royal', 'butter', 'coral', 'mint', 'sky', 'peach'];

export const CategoriesShelfScreen: React.FC<CategoriesShelfScreenProps> = ({
  items,
  categories,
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
  const now = new Date();
  const currentY = now.getFullYear();
  const currentM0 = now.getMonth();

  const [selectedCatId, setSelectedCatId] = useState<string>(
    categories[0]?.id || 'gaming'
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddCatModal, setShowAddCatModal] = useState(false);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  useScrollLock(showAddCatModal);

  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState<CategoryColorKey>('sky');
  const [newIcon, setNewIcon] = useState('home');

  const activeCategory =
    categories.find((c) => c.id === selectedCatId) || categories[0];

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
    setSelectedCatId(created.id);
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
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              hapticLight();
              setShowAddCatModal(true);
            }}
            aria-label={t.addCategory}
            className="inline-flex items-center gap-1 h-10 px-3.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-border font-label text-label-sm transition-colors hover:bg-light-surface-container-low dark:hover:bg-dark-card-low active:scale-95"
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
            className={`inline-flex items-center justify-center w-10 h-10 rounded-full border transition-colors ${
              searchOpen
                ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-[#F7F7F5] dark:text-[#141413] dark:border-[#F7F7F5]'
                : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border'
            }`}
          >
            <AppIcon name={searchOpen ? 'close' : 'search'} size={18} />
          </button>
        </div>
      </header>

      {/* Instant Search Bar */}
      {searchOpen && (
        <div className="-mt-2 animate-popover-enter">
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border focus-within:border-light-primary dark:focus-within:border-[#F7F7F5] shadow-sm">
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

      {/* Clean Vertical 2-Column Tactile Grid of Category Cards (No Cramped Carousel!) */}
      <section aria-label={t.categoriesTitle} className="grid grid-cols-2 gap-3">
        {categorySummaries.map(({ category, items: catItems, monthlyTotal }) => {
          const theme = CATEGORY_THEME_MAP[category.color] || CATEGORY_THEME_MAP.mint;
          const isSelected = category.id === activeCategory?.id && !searchQuery.trim();
          const title = getDefaultCategoryName(
            category.id,
            category.nameAr,
            category.nameEn,
            lang
          );

          return (
            <button
              key={category.id}
              type="button"
              onClick={() => {
                hapticLight();
                setSelectedCatId(category.id);
                setSearchQuery('');
              }}
              className={`rounded-2xl ${theme.bg} ${theme.text} p-4 flex flex-col justify-between min-h-[148px] text-start transition-all duration-state-change active:scale-[0.98] ${
                isSelected
                  ? 'shadow-lg ring-2 ring-light-primary dark:ring-[#F7F7F5] ring-offset-2 ring-offset-light-surface dark:ring-offset-dark-surface'
                  : 'shadow-sm opacity-95 hover:opacity-100'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5 w-full">
                <div className="min-w-0">
                  <h2 className="font-headline text-[15px] leading-[20px] font-bold line-clamp-2">
                    {title}
                  </h2>
                  <p className="font-body text-[12px] mt-0.5 opacity-85">
                    {t.itemsCount(catItems.length)}
                  </p>
                </div>
                <span className="inline-flex items-center justify-center shrink-0 opacity-90">
                  <AppIcon name={category.icon} size={20} />
                </span>
              </div>

              <div className="flex flex-col gap-2.5 mt-3 w-full">
                {catItems.length > 0 && (
                  <div
                    className="flex -space-x-2 rtl:space-x-reverse items-center"
                    aria-hidden="true"
                  >
                    {catItems.slice(0, 3).map((it) => (
                      <div
                        key={it.id}
                        className={`rounded-full border-2 ${theme.border} shadow-sm`}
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
                      <span
                        className={`w-7 h-7 rounded-full bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center font-num text-[10px] font-bold border-2 ${theme.border}`}
                      >
                        +{catItems.length - 3}
                      </span>
                    )}
                  </div>
                )}

                <div className="w-full">
                  <p className="font-label text-[10px] opacity-80">{t.monthlyTotal}</p>
                  <p className="font-headline font-num text-[16px] leading-[22px] font-bold tabular-nums mt-0.5 whitespace-nowrap">
                    {formatMoney(monthlyTotal, currency, lang)}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Active Category Items List */}
      <section className="flex flex-col gap-3">
        <header className="flex items-center justify-between gap-2">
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
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.itemsCount(displayedItems.length)}
            </span>
            {activeCategory && !searchQuery.trim() && (
              <button
                type="button"
                onClick={() => onAddItemInCategory(activeCategory.id)}
                className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] inline-flex items-center justify-center active:scale-95 transition-transform"
                aria-label={t.addToCategory}
              >
                <AppIcon name="add" size={16} strokeWidth={2.4} />
              </button>
            )}
          </div>
        </header>

        {displayedItems.length === 0 ? (
          <div className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-6 text-center border border-light-outline-variant/60 dark:border-dark-border shadow-sm flex flex-col items-center gap-3">
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.noItemsInCategory}
            </p>
            {activeCategory && !searchQuery.trim() && (
              <button
                type="button"
                onClick={() => onAddItemInCategory(activeCategory.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] font-label text-label-md active:scale-95 transition-transform"
              >
                <AppIcon name="add" size={17} strokeWidth={2.4} />
                <span>{t.addToCategory}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-2 shadow-sm border border-light-outline-variant/60 dark:border-dark-border flex flex-col divide-y divide-light-outline-variant/40 dark:divide-dark-border/60">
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
                  ? 'bg-sky text-on-sky dark:bg-dark-sky dark:text-dark-on-sky'
                  : isPrepaid
                  ? 'bg-butter text-on-butter dark:bg-dark-butter dark:text-dark-on-butter'
                  : isInst
                  ? 'bg-peach text-on-peach dark:bg-dark-peach dark:text-dark-on-peach'
                  : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant';

              return (
                <div key={item.id} className="flex flex-col">
                  <div className="flex items-center justify-between p-2.5 sm:p-3 gap-2.5 hover:bg-light-surface-container-low/50 dark:hover:bg-dark-card-low/60 rounded-xl transition-colors">
                    <button
                      type="button"
                      onClick={() => onEditItem(item)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-start"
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
                              <span className="font-label text-[10px] text-on-peach dark:text-dark-on-peach bg-peach/60 dark:bg-dark-peach px-2 py-0.5 rounded-full tabular-nums">
                                {t.installmentProgress(
                                  item.paidInstallments || 0,
                                  item.totalInstallments
                                )}
                              </span>
                            )}
                        </div>
                        {isPrepaid && startIso && (
                          <p className="font-label text-[10px] text-light-on-surface-variant/85 dark:text-dark-on-surface-variant/85 mt-0.5 tabular-nums">
                            {t.purchasedOnLabel(formatFullDate(startIso, lang))}
                          </p>
                        )}
                        {debtPct !== null && (
                          <div className="w-28 h-1.5 rounded-full bg-peach/50 dark:bg-dark-peach overflow-hidden mt-1.5">
                            <div
                              className="h-full rounded-full bg-coral dark:bg-dark-on-peach transition-all duration-300"
                              style={{ width: `${debtPct}%` }}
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
                                ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413]'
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
                          onClick={() => {
                            hapticLight();
                            onTogglePaid(item.id, currentY, currentM0);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold transition-all active:scale-95 ${
                            isPaid
                              ? 'accent-pill'
                              : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant/80 dark:border-dark-border'
                          }`}
                        >
                          <AppIcon
                            name={isPaid ? 'check_circle' : 'radio_button_unchecked'}
                            size={13}
                          />
                          <span>{isPaid ? t.paid : t.markPaid}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && item.notes && (
                    <div className="animate-popover-enter mx-3 mb-2.5 px-3 py-2 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border">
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
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-[2px] animate-backdrop-enter overscroll-none touch-none"
          onClick={() => setShowAddCatModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain touch-pan-y no-scrollbar rounded-t-2xl sm:rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card p-6 shadow-2xl border border-light-outline-variant/60 dark:border-dark-border animate-sheet-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {t.newCategoryTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddCatModal(false)}
                className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface"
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
                  className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus:border-light-primary dark:focus:border-[#F7F7F5] focus:ring-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface px-3.5 py-2.5"
                />
              </div>

              <div>
                <span className="block font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2">
                  {t.categoryColor}
                </span>
                <div className="flex items-center justify-between gap-2 px-1">
                  {COLOR_KEYS.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setNewColor(key)}
                      className={`w-9 h-9 rounded-full transition-transform shrink-0 ${
                        newColor === key
                          ? 'ring-2 ring-light-primary dark:ring-[#F7F7F5] ring-offset-2 dark:ring-offset-dark-card scale-110'
                          : 'border border-black/10 dark:border-white/10'
                      }`}
                      style={{ backgroundColor: CATEGORY_THEME_MAP[key].swatch }}
                      aria-label={key}
                    />
                  ))}
                </div>
              </div>

              <div>
                <span className="block font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2">
                  {t.categoryIcon}
                </span>
                <div className="grid grid-cols-6 gap-2">
                  {CATEGORY_ICONS.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setNewIcon(icon)}
                      className={`h-10 rounded-xl inline-flex items-center justify-center border transition-colors ${
                        newIcon === icon
                          ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] border-light-primary dark:border-[#F7F7F5]'
                          : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant/60 dark:border-dark-border'
                      }`}
                    >
                      <AppIcon name={icon} size={19} />
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full mt-2 rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] py-3.5 font-label text-label-lg shadow-md active:scale-95 transition-transform"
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

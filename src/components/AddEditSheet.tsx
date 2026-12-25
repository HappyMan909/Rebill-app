import React, { useEffect, useMemo, useState } from 'react';
import {
  type BrandPreset,
  CUSTOM_BADGE_COLORS,
  CUSTOM_EMOJIS,
  resolveBrand,
  searchBrands,
} from '../data/brands';
import { PAYMENT_METHOD_SUGGESTIONS } from '../data/seed';
import type {
  BillingCycle,
  Category,
  ItemCurrency,
  Language,
  LogoMode,
  SubscriptionItem,
  SubscriptionStatus,
} from '../types';
import { convertCurrencyValue } from '../utils/calculations';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import {
  formatFullDate,
  formatMoney,
  getCurrencySymbol,
  getDefaultCategoryName,
  getTranslations,
} from '../utils/i18n';
import { requestNotificationPermission } from '../utils/notifications';
import { AppIcon } from './AppIcon';
import { BrandLogo } from './BrandLogo';
import { CurrencyPickerModal } from './CurrencyPickerModal';

interface AddEditSheetProps {
  isOpen: boolean;
  editingItem: SubscriptionItem | null;
  defaultCategoryId?: string;
  categories: Category[];
  lang: Language;
  currency: string;
  usdToSarRate: number;
  customRates?: Record<string, number>;
  isPaidCurrentMonth?: boolean;
  onClose: () => void;
  onSave: (
    data: Omit<SubscriptionItem, 'id' | 'createdAt'>,
    existingId?: string
  ) => boolean | void;
  onDelete?: (id: string) => void;
  onTogglePaidCurrentMonth?: (id: string) => void;
}

function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const AddEditSheet: React.FC<AddEditSheetProps> = ({
  isOpen,
  editingItem,
  defaultCategoryId,
  categories,
  lang,
  currency,
  usdToSarRate,
  customRates,
  isPaidCurrentMonth = false,
  onClose,
  onSave,
  onDelete,
  onTogglePaidCurrentMonth,
}) => {
  const t = getTranslations(lang);

  const [serviceInput, setServiceInput] = useState('');
  const [websiteInput, setWebsiteInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [itemCurrency, setItemCurrency] = useState<ItemCurrency>(currency);
  const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [categoryId, setCategoryId] = useState<string>(
    defaultCategoryId || categories[0]?.id || 'streaming'
  );
  const [renewalDate, setRenewalDate] = useState(getTodayIso());
  const [logoMode, setLogoMode] = useState<LogoMode>('auto');
  const [customEmoji, setCustomEmoji] = useState('💳');
  const [customColorIdx, setCustomColorIdx] = useState(0);

  // Notes, payment method, status, reminders
  const [paymentMethod, setPaymentMethod] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<SubscriptionStatus>('active');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderDays, setReminderDays] = useState(1);

  // Installment Plan fields
  const [totalDebtInput, setTotalDebtInput] = useState('');
  const [paidDebtInput, setPaidDebtInput] = useState('');
  const [totalInstInput, setTotalInstInput] = useState('4');
  const [paidInstInput, setPaidInstInput] = useState('0');

  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmDelete(false);

    if (editingItem) {
      setServiceInput(editingItem.name);
      setWebsiteInput(editingItem.website || '');
      setAmountInput(String(editingItem.amount));
      setItemCurrency(editingItem.currency || currency);
      setCycle(editingItem.cycle);
      setCategoryId(editingItem.categoryId);
      setRenewalDate(editingItem.renewalDate);
      setLogoMode(editingItem.logoMode || 'auto');
      setPaymentMethod(editingItem.paymentMethod || '');
      setNotes(editingItem.notes || '');
      setStatus(editingItem.status === 'paused' ? 'paused' : 'active');
      setReminderEnabled(editingItem.reminderEnabled !== false);
      setReminderDays(
        typeof editingItem.reminderDaysBefore === 'number'
          ? Math.max(0, Math.min(30, editingItem.reminderDaysBefore))
          : 1
      );

      if (editingItem.customBadge) {
        setCustomEmoji(editingItem.customBadge.emoji);
        const foundIdx = CUSTOM_BADGE_COLORS.findIndex(
          (c) => c.bg === editingItem.customBadge?.bgColor
        );
        setCustomColorIdx(foundIdx >= 0 ? foundIdx : 0);
      } else {
        setCustomEmoji('💳');
        setCustomColorIdx(0);
      }
      setTotalDebtInput(
        editingItem.totalDebtAmount !== undefined ? String(editingItem.totalDebtAmount) : ''
      );
      setPaidDebtInput(
        editingItem.paidDebtAmount !== undefined ? String(editingItem.paidDebtAmount) : ''
      );
      setTotalInstInput(
        editingItem.totalInstallments !== undefined ? String(editingItem.totalInstallments) : '4'
      );
      setPaidInstInput(
        editingItem.paidInstallments !== undefined ? String(editingItem.paidInstallments) : '0'
      );
    } else {
      setServiceInput('');
      setWebsiteInput('');
      setAmountInput('');
      setItemCurrency(currency);
      setCycle(defaultCategoryId === 'debts' ? 'debt' : 'monthly');
      setCategoryId(defaultCategoryId || 'streaming');
      setRenewalDate(getTodayIso());
      setLogoMode('auto');
      setCustomEmoji('💳');
      setCustomColorIdx(0);
      setPaymentMethod('');
      setNotes('');
      setStatus('active');
      setReminderEnabled(true);
      setReminderDays(1);
      setTotalDebtInput('');
      setPaidDebtInput('');
      setTotalInstInput('4');
      setPaidInstInput('0');
    }
  }, [isOpen, editingItem, defaultCategoryId, currency]);

  const resolved = useMemo(
    () => resolveBrand(serviceInput, websiteInput),
    [serviceInput, websiteInput]
  );

  const quickSuggestions = useMemo(() => searchBrands(serviceInput, 10), [serviceInput]);

  // Quick currency pills: always include app's main currency + USD + active itemCurrency
  const quickCurrencies = useMemo(() => {
    const list = [currency];
    if (!list.includes('USD')) list.push('USD');
    if (!list.includes('EUR') && list.length < 3) list.push('EUR');
    if (!list.includes(itemCurrency)) list.push(itemCurrency);
    return list.slice(0, 3);
  }, [currency, itemCurrency]);

  const applyPreset = (preset: BrandPreset) => {
    setServiceInput(preset.name);
    setWebsiteInput(preset.domain);
    setLogoMode('auto');
    if (categories.some((c) => c.id === preset.suggestedCategoryId)) {
      setCategoryId(preset.suggestedCategoryId);
    }
    if (preset.suggestedCategoryId === 'debts') {
      setCycle('debt');
    }
  };

  const handleCycleChange = (nextCycle: BillingCycle) => {
    hapticLight();
    setCycle(nextCycle);
    if (nextCycle === 'debt' && categories.some((c) => c.id === 'debts')) {
      setCategoryId('debts');
    }
  };

  const handleInstallmentChange = (nextTotalStr: string, nextPaidStr: string) => {
    setTotalInstInput(nextTotalStr);
    setPaidInstInput(nextPaidStr);
    const amt = parseFloat(amountInput);
    const totInst = parseInt(nextTotalStr, 10);
    const pdInst = parseInt(nextPaidStr, 10);
    if (Number.isFinite(amt) && amt > 0) {
      if (Number.isFinite(totInst) && totInst > 0) {
        setTotalDebtInput(String(Number((amt * totInst).toFixed(2))));
      }
      if (Number.isFinite(pdInst) && pdInst >= 0) {
        setPaidDebtInput(String(Number((amt * pdInst).toFixed(2))));
      }
    }
  };

  if (!isOpen) return null;

  const customColor = CUSTOM_BADGE_COLORS[customColorIdx] || CUSTOM_BADGE_COLORS[0];
  const itemSym = getCurrencySymbol(itemCurrency, lang);
  const parsedAmountPreview = parseFloat(amountInput.replace(/,/g, ''));
  const showConversionPreview =
    Number.isFinite(parsedAmountPreview) &&
    parsedAmountPreview > 0 &&
    itemCurrency !== currency;
  const convertedPreviewVal = showConversionPreview
    ? convertCurrencyValue(
        parsedAmountPreview,
        itemCurrency,
        currency,
        usdToSarRate,
        customRates
      )
    : 0;

  const paymentSuggestions =
    lang === 'ar' ? PAYMENT_METHOD_SUGGESTIONS.ar : PAYMENT_METHOD_SUGGESTIONS.en;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = serviceInput.trim();
    const parsedAmount = parseFloat(amountInput.replace(/,/g, ''));
    if (!cleanedName || !Number.isFinite(parsedAmount) || parsedAmount <= 0) return;

    const finalDomain = resolved.domain || websiteInput.trim() || undefined;
    const totalInst = Math.max(0, parseInt(totalInstInput, 10) || 0);
    const paidInst = Math.max(0, parseInt(paidInstInput, 10) || 0);
    const parsedTotalDebt = parseFloat(totalDebtInput.replace(/,/g, ''));
    const parsedPaidDebt = parseFloat(paidDebtInput.replace(/,/g, ''));

    const payload: Omit<SubscriptionItem, 'id' | 'createdAt'> = {
      name: cleanedName,
      website: finalDomain,
      amount: Number(parsedAmount.toFixed(2)),
      currency: itemCurrency,
      cycle,
      categoryId,
      renewalDate: renewalDate || getTodayIso(),
      logoMode,
      brandColor: resolved.bgColor,
      brandTextColor: resolved.textColor,
      brandShort: resolved.short,
      status,
      paymentMethod: paymentMethod.trim() || undefined,
      notes: notes.trim() || undefined,
      reminderEnabled,
      reminderDaysBefore: Math.max(0, Math.min(30, reminderDays)),
      customBadge:
        logoMode === 'custom'
          ? {
              emoji: customEmoji,
              bgColor: customColor.bg,
              textColor: customColor.text,
            }
          : undefined,
      ...(cycle === 'debt'
        ? {
            totalDebtAmount:
              Number.isFinite(parsedTotalDebt) && parsedTotalDebt > 0
                ? Number(parsedTotalDebt.toFixed(2))
                : Number((parsedAmount * Math.max(1, totalInst)).toFixed(2)),
            paidDebtAmount:
              Number.isFinite(parsedPaidDebt) && parsedPaidDebt >= 0
                ? Number(parsedPaidDebt.toFixed(2))
                : Number((parsedAmount * paidInst).toFixed(2)),
            totalInstallments: totalInst > 0 ? totalInst : undefined,
            paidInstallments: totalInst > 0 ? Math.min(totalInst, paidInst) : undefined,
          }
        : {
            totalDebtAmount: undefined,
            paidDebtAmount: undefined,
            totalInstallments: undefined,
            paidInstallments: undefined,
          }),
    };

    const saved = onSave(payload, editingItem?.id);
    if (saved === false) return;
    if (reminderEnabled) {
      requestNotificationPermission({ language: lang }).catch(() => {});
    }
    hapticSuccess();
    onClose();
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[2px] animate-backdrop-enter"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheet-title"
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md max-h-[92vh] overflow-y-auto no-scrollbar rounded-t-2xl bg-light-surface-container-lowest dark:bg-dark-card p-5 pb-8 shadow-2xl border-t border-light-outline-variant/60 dark:border-dark-border flex flex-col gap-5 animate-sheet-enter"
        >
          <div
            className="w-10 h-1 rounded-full bg-light-outline-variant dark:bg-dark-card-high mx-auto -mt-1 shrink-0"
            aria-hidden="true"
          />

          <header className="flex items-center justify-between gap-3">
            <h2
              id="sheet-title"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
            >
              {editingItem ? t.editSubscription : t.addSubscription}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-lowest dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-border"
            >
              <AppIcon name="close" size={18} />
            </button>
          </header>

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {/* Service Search Input + Offline 109-Brand Library */}
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="service-input"
                  className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  {t.serviceOrUrl}
                </label>

                <div className="inline-flex items-center p-0.5 rounded-full bg-light-surface-container dark:bg-dark-card-low text-[11px]">
                  <button
                    type="button"
                    onClick={() => setLogoMode('auto')}
                    className={`px-2.5 py-0.5 rounded-full font-label font-semibold transition-all ${
                      logoMode === 'auto'
                        ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-xs'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {t.autoLogo}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLogoMode('custom')}
                    className={`px-2.5 py-0.5 rounded-full font-label font-semibold transition-all ${
                      logoMode === 'custom'
                        ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-xs'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {t.customBadge}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus-within:border-light-primary dark:focus-within:border-[#F7F7F5] transition-colors">
                <BrandLogo
                  name={serviceInput || '?'}
                  website={websiteInput}
                  logoMode={logoMode}
                  customBadge={{
                    emoji: customEmoji,
                    bgColor: customColor.bg,
                    textColor: customColor.text,
                  }}
                  size="lg"
                />
                <input
                  id="service-input"
                  type="text"
                  required
                  value={serviceInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setServiceInput(val);
                    if (val.includes('.')) {
                      setWebsiteInput(val.trim());
                    }
                  }}
                  placeholder={t.servicePlaceholder}
                  className="w-full bg-transparent border-none focus:ring-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant p-0"
                />
                <AppIcon
                  name="search"
                  size={18}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant mx-1"
                />
              </div>

              {logoMode === 'auto' && quickSuggestions.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
                  {quickSuggestions.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        hapticLight();
                        applyPreset(preset);
                      }}
                      className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-card-low hover:bg-light-surface-container dark:hover:bg-dark-card-high border border-light-outline-variant/60 dark:border-dark-border font-label text-[11px] text-light-on-surface dark:text-dark-on-surface transition-colors"
                    >
                      <img
                        src={preset.localLogo}
                        alt=""
                        className="w-4 h-4 rounded-[4px] object-contain shrink-0"
                      />
                      <span>{lang === 'ar' ? preset.nameAr : preset.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {logoMode === 'custom' && (
                <div className="animate-popover-enter p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/70 dark:border-dark-border flex flex-col gap-3 mt-1">
                  <div>
                    <span className="block font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5">
                      {t.chooseEmoji}
                    </span>
                    <div className="grid grid-cols-8 gap-1.5">
                      {CUSTOM_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setCustomEmoji(em)}
                          className={`h-8 rounded-lg inline-flex items-center justify-center text-base transition-transform ${
                            customEmoji === em
                              ? 'bg-light-primary/15 dark:bg-white/15 ring-2 ring-light-primary dark:ring-[#F7F7F5] scale-105'
                              : 'bg-light-surface-container-lowest dark:bg-dark-card'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5">
                      {t.chooseColor}
                    </span>
                    <div className="flex items-center gap-2">
                      {CUSTOM_BADGE_COLORS.map((col, idx) => (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => setCustomColorIdx(idx)}
                          className={`w-7 h-7 rounded-full transition-transform ${
                            customColorIdx === idx
                              ? 'ring-2 ring-light-primary dark:ring-[#F7F7F5] ring-offset-2 dark:ring-offset-dark-card-low scale-110'
                              : 'border border-light-outline-variant dark:border-dark-border'
                          }`}
                          style={{ backgroundColor: col.bg }}
                          aria-label={col.id}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Amount Input + Searchable 40-Currency Selector */}
            <section className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="price-input"
                  className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  {cycle === 'debt' ? t.installmentAmount : t.amount}
                </label>

                <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-light-surface-container dark:bg-dark-card-low text-[11px]">
                  {quickCurrencies.map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => {
                        hapticLight();
                        setItemCurrency(cur);
                      }}
                      className={`px-2.5 py-0.5 rounded-full font-num font-bold transition-all ${
                        itemCurrency === cur
                          ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-xs'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {cur}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      hapticLight();
                      setShowCurrencyPicker(true);
                    }}
                    className="px-2 py-0.5 rounded-full font-label font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface inline-flex items-center gap-0.5"
                  >
                    <span>{t.moreCurrencies}</span>
                    <AppIcon name="expand_more" size={13} />
                  </button>
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-3 px-4 py-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus-within:border-light-primary dark:focus-within:border-[#F7F7F5]">
                <input
                  id="price-input"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  inputMode="decimal"
                  dir="ltr"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-transparent border-none focus:ring-0 font-display font-num text-display-lg-mobile text-light-on-surface dark:text-dark-on-surface tabular-nums p-0 text-start rtl:text-end"
                />
                <span className="font-headline text-headline-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                  {itemSym}
                </span>
              </div>

              {showConversionPreview && (
                <p className="font-label text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant px-1 tabular-nums">
                  {t.convertedHint(formatMoney(convertedPreviewVal, currency, lang))}
                </p>
              )}
            </section>

            {/* Billing Cycle Segmented Pill */}
            <section className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.billingCycle}
              </span>
              <div
                role="tablist"
                aria-label={t.billingCycle}
                className="grid grid-cols-3 p-1 rounded-full bg-light-surface-container dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border"
              >
                {(
                  [
                    { id: 'monthly', label: t.cycleMonthly },
                    { id: 'yearly', label: t.cycleYearly },
                    { id: 'debt', label: t.cycleDebt },
                  ] as const
                ).map((opt) => {
                  const active = cycle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      role="tab"
                      type="button"
                      aria-selected={active}
                      onClick={() => handleCycleChange(opt.id)}
                      className={`py-2 px-2 rounded-full text-center transition-all ${
                        active
                          ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      <span className="font-label text-label-md whitespace-nowrap">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Installment Plan Details */}
            {cycle === 'debt' && (
              <section className="animate-popover-enter rounded-2xl bg-peach/40 dark:bg-dark-peach/65 border border-peach dark:border-dark-on-peach/20 p-4 flex flex-col gap-3">
                <div className="flex items-center gap-2 text-on-peach dark:text-dark-on-peach">
                  <AppIcon name="credit_score" size={17} />
                  <span className="font-title text-title-md">{t.paymentPlanDetails}</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-label text-[11px] text-on-peach/80 dark:text-dark-on-peach/80 mb-1">
                      {t.totalInstallments}
                    </label>
                    <input
                      type="number"
                      min="1"
                      inputMode="numeric"
                      dir="ltr"
                      value={totalInstInput}
                      onChange={(e) => handleInstallmentChange(e.target.value, paidInstInput)}
                      className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-on-peach/20 dark:border-dark-on-peach/20 font-num text-body-md text-light-on-surface dark:text-dark-on-surface px-3 py-2 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-[11px] text-on-peach/80 dark:text-dark-on-peach/80 mb-1">
                      {t.paidInstallments}
                    </label>
                    <input
                      type="number"
                      min="0"
                      inputMode="numeric"
                      dir="ltr"
                      value={paidInstInput}
                      onChange={(e) => handleInstallmentChange(totalInstInput, e.target.value)}
                      className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-on-peach/20 dark:border-dark-on-peach/20 font-num text-body-md text-light-on-surface dark:text-dark-on-surface px-3 py-2 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-[11px] text-on-peach/80 dark:text-dark-on-peach/80 mb-1">
                      {t.totalPlanAmount} ({itemSym})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      dir="ltr"
                      value={totalDebtInput}
                      onChange={(e) => setTotalDebtInput(e.target.value)}
                      placeholder="1800"
                      className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-on-peach/20 dark:border-dark-on-peach/20 font-num text-body-md text-light-on-surface dark:text-dark-on-surface px-3 py-2 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-label text-[11px] text-on-peach/80 dark:text-dark-on-peach/80 mb-1">
                      {t.paidSoFar} ({itemSym})
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      dir="ltr"
                      value={paidDebtInput}
                      onChange={(e) => setPaidDebtInput(e.target.value)}
                      placeholder="900"
                      className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-on-peach/20 dark:border-dark-on-peach/20 font-num text-body-md text-light-on-surface dark:text-dark-on-surface px-3 py-2 tabular-nums"
                    />
                  </div>
                </div>
              </section>
            )}

            {/* Category Chips */}
            <section className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.category}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {categories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        hapticLight();
                        setCategoryId(cat.id);
                      }}
                      className={`rounded-full px-3.5 py-2 transition-all ${
                        selected
                          ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] shadow-sm'
                          : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-border'
                      }`}
                    >
                      <span className="font-label text-label-md">
                        {getDefaultCategoryName(cat.id, cat.nameAr, cat.nameEn, lang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Next Renewal Date Picker */}
            <section className="relative flex items-center justify-between px-4 py-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border">
              <div className="flex items-center gap-3">
                <AppIcon
                  name="calendar_today"
                  size={18}
                  className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                />
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {t.nextRenewal}
                </span>
              </div>
              <div className="relative flex items-center gap-1.5">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {formatFullDate(renewalDate, lang)}
                </span>
                <input
                  type="date"
                  aria-label={t.nextRenewal}
                  value={renewalDate}
                  onChange={(e) => setRenewalDate(e.target.value)}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
              </div>
            </section>

            {/* Redesigned Tactile Per-Subscription Notification Toggle Switch + Stepper */}
            <section className="flex flex-col gap-3 p-4 rounded-2xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/70 dark:border-dark-border">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 transition-colors ${
                      reminderEnabled
                        ? 'accent-pill'
                        : 'bg-light-surface-container dark:bg-dark-card-high text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    <AppIcon
                      name={reminderEnabled ? 'notifications_active' : 'notifications_off'}
                      size={18}
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {t.reminderSectionLabel}
                    </p>
                    <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {reminderEnabled
                        ? `${t.notificationsOn} · ${t.daysBeforeLabel(reminderDays)}`
                        : t.notificationsOff}
                    </p>
                  </div>
                </div>

                {/* Clear Tactile ON/OFF Toggle Switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={reminderEnabled}
                  aria-label={t.reminderSectionLabel}
                  onClick={() => {
                    hapticLight();
                    setReminderEnabled((v) => !v);
                  }}
                  dir="ltr"
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none ${
                    reminderEnabled
                      ? 'bg-light-primary dark:bg-[#F7F7F5]'
                      : 'bg-light-outline-variant dark:bg-dark-card-high'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-[#141413] shadow-sm transition-transform duration-200 ${
                      reminderEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {reminderEnabled && (
                <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant/50 dark:border-dark-border">
                  {/* Preset Quick Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { days: 0, label: t.notifySameDay },
                      { days: 1, label: t.notify1Day },
                      { days: 3, label: t.notify3Days },
                      { days: 5, label: t.notify5Days },
                      { days: 7, label: t.notify7Days },
                    ].map((opt) => {
                      const active = reminderDays === opt.days;
                      return (
                        <button
                          key={opt.days}
                          type="button"
                          onClick={() => {
                            hapticLight();
                            setReminderDays(opt.days);
                          }}
                          className={`px-3 py-1 rounded-full font-label text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413]'
                              : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant/60 dark:border-dark-border'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Clean Tactile - / + Stepper Control (0–30 days) */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {t.customDaysLabel}
                    </span>
                    <div
                      dir="ltr"
                      className="inline-flex items-center gap-1 p-1 rounded-full bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          hapticLight();
                          setReminderDays((d) => Math.max(0, d - 1));
                        }}
                        disabled={reminderDays <= 0}
                        aria-label="Decrease reminder days"
                        className="w-7 h-7 rounded-full bg-light-surface-container-low dark:bg-dark-card-low inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface disabled:opacity-35 active:scale-90 transition-transform"
                      >
                        <AppIcon name="remove" size={15} />
                      </button>
                      <span className="min-w-[44px] text-center font-num text-body-md font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {t.daysShort(reminderDays)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          hapticLight();
                          setReminderDays((d) => Math.min(30, d + 1));
                        }}
                        disabled={reminderDays >= 30}
                        aria-label="Increase reminder days"
                        className="w-7 h-7 rounded-full bg-light-surface-container-low dark:bg-dark-card-low inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface disabled:opacity-35 active:scale-90 transition-transform"
                      >
                        <AppIcon name="add" size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Optional Payment Method */}
            <section className="flex flex-col gap-2">
              <label
                htmlFor="payment-method-input"
                className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                {t.paymentMethodLabel}
              </label>
              <input
                id="payment-method-input"
                type="text"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                placeholder={t.paymentMethodPlaceholder}
                className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus:border-light-primary dark:focus:border-[#F7F7F5] focus:ring-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface px-3.5 py-2.5"
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                {paymentSuggestions.map((method) => {
                  const active = paymentMethod === method;
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(active ? '' : method)}
                      className={`px-2.5 py-1 rounded-full font-label text-[11px] transition-colors ${
                        active
                          ? 'bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413]'
                          : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant/60 dark:border-dark-border'
                      }`}
                    >
                      {method}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Optional Multi-line Notes */}
            <section className="flex flex-col gap-2">
              <label
                htmlFor="notes-input"
                className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                {t.notesLabel}
              </label>
              <textarea
                id="notes-input"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t.notesPlaceholder}
                className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus:border-light-primary dark:focus:border-[#F7F7F5] focus:ring-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface px-3.5 py-2.5 resize-none"
              />
            </section>

            {/* Edit Mode Utilities */}
            {editingItem && (
              <section className="flex flex-col gap-2">
                {onTogglePaidCurrentMonth && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticLight();
                      onTogglePaidCurrentMonth(editingItem.id);
                    }}
                    className={`flex items-center justify-between px-4 py-3 rounded-xl border transition-colors ${
                      isPaidCurrentMonth
                        ? 'accent-pill border-transparent'
                        : 'bg-light-surface-container-low dark:bg-dark-card-low border-light-outline-variant dark:border-dark-border text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    <span className="font-label text-label-md">{t.paidForCurrentMonth}</span>
                    <AppIcon
                      name={isPaidCurrentMonth ? 'check_circle' : 'radio_button_unchecked'}
                      size={20}
                    />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    hapticLight();
                    setStatus((s) => (s === 'paused' ? 'active' : 'paused'));
                  }}
                  className={`w-full flex items-center justify-center gap-1.5 px-3 py-3 rounded-xl border font-label text-label-md transition-colors ${
                    status === 'paused'
                      ? 'bg-butter text-on-butter dark:bg-dark-butter dark:text-dark-on-butter border-butter dark:border-dark-on-butter/20'
                      : 'bg-light-surface-container-low dark:bg-dark-card-low border-light-outline-variant dark:border-dark-border text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  <AppIcon
                    name={status === 'paused' ? 'play_circle' : 'pause_circle'}
                    size={18}
                  />
                  <span>
                    {status === 'paused' ? t.resumeSubscription : t.pauseSubscription}
                  </span>
                </button>

                {status === 'paused' && (
                  <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant px-1">
                    {t.pausedHint}
                  </p>
                )}
              </section>
            )}

            {/* Primary CTA + Delete */}
            <div className="flex items-center gap-2.5 pt-1">
              {editingItem && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    if (!confirmDelete) {
                      setConfirmDelete(true);
                      return;
                    }
                    onDelete(editingItem.id);
                    onClose();
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full px-5 py-4 font-label text-label-md transition-all active:scale-95 shrink-0 ${
                    confirmDelete
                      ? 'bg-coral text-on-coral shadow-md'
                      : 'bg-light-surface-container-low dark:bg-dark-card-low text-coral dark:text-[#FF8A86] border border-coral/30 dark:border-[#FF8A86]/30'
                  }`}
                >
                  <AppIcon name="delete" size={17} />
                  <span>{confirmDelete ? t.confirmDelete : t.deleteItem}</span>
                </button>
              )}

              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center rounded-full bg-light-primary text-light-on-primary dark:bg-[#F7F7F5] dark:text-[#141413] px-6 py-4 shadow-md transition-transform active:scale-95"
              >
                <span className="font-label text-label-lg">
                  {editingItem ? t.saveChanges : t.saveAdd}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <CurrencyPickerModal
        isOpen={showCurrencyPicker}
        selectedCode={itemCurrency}
        lang={lang}
        onSelect={setItemCurrency}
        onClose={() => setShowCurrencyPicker(false)}
      />
    </>
  );
};

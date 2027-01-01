import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  type BrandPreset,
  CUSTOM_BADGE_COLORS,
  CUSTOM_EMOJIS,
  getFaviconUrl,
  resolveBrand,
  searchBrands,
} from '../data/brands';
import {
  CATEGORY_COLOR_KEYS,
  getCategoryTheme,
  resolveBadgeTokenFromHex,
} from '../data/palette';
import { PAYMENT_METHOD_ICON_OPTIONS } from '../data/seed';
import type {
  BillingCycle,
  Category,
  CategoryColorKey,
  ItemCurrency,
  Language,
  LogoMode,
  PaymentMethod,
  SubscriptionItem,
  SubscriptionStatus,
} from '../types';
import {
  addMonthsClamped,
  convertCurrencyValue,
  daysBetweenIso,
  getEffectiveEndDate,
  getEffectiveStartDate,
  getTodayIso,
  isInstallmentCycle,
  isPrepaidCycle,
  round2,
  syncInstallmentOnCountChange,
  syncInstallmentOnMonthlyChange,
  syncInstallmentOnTotalAmountChange,
} from '../utils/calculations';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import {
  formatFullDate,
  formatMoney,
  getCurrencySymbol,
  getDefaultCategoryName,
  getPaymentMethodName,
  getTranslations,
} from '../utils/i18n';
import { requestNotificationPermission } from '../utils/notifications';
import { useScrollLock } from '../utils/useScrollLock';
import { AppIcon, extractLastGrapheme } from './AppIcon';
import { BrandLogo } from './BrandLogo';
import { CurrencyPickerModal } from './CurrencyPickerModal';

type PrepaidPreset = '1' | '3' | '6' | '12' | 'custom';

interface AddEditSheetProps {
  isOpen: boolean;
  editingItem: SubscriptionItem | null;
  renewMode?: boolean;
  defaultCategoryId?: string;
  categories: Category[];
  paymentMethods: PaymentMethod[];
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
  onAddPaymentMethod?: (pm: Omit<PaymentMethod, 'id'>) => PaymentMethod;
  onDelete?: (id: string) => void;
  onTogglePaidCurrentMonth?: (id: string) => void;
}

export const AddEditSheet: React.FC<AddEditSheetProps> = ({
  isOpen,
  editingItem,
  renewMode = false,
  defaultCategoryId,
  categories,
  paymentMethods,
  lang,
  currency,
  usdToSarRate,
  customRates,
  isPaidCurrentMonth = false,
  onClose,
  onSave,
  onAddPaymentMethod,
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
  const [startDate, setStartDate] = useState(getTodayIso());
  const [endDate, setEndDate] = useState('');
  const [renewalDate, setRenewalDate] = useState(getTodayIso());
  const [startDateTouched, setStartDateTouched] = useState(false);
  const [prepaidPreset, setPrepaidPreset] = useState<PrepaidPreset>('6');
  const [logoMode, setLogoMode] = useState<LogoMode>('auto');
  const [customEmoji, setCustomEmoji] = useState('💳');
  const [customColorIdx, setCustomColorIdx] = useState(0);
  const customEmojiInputRef = useRef<HTMLInputElement>(null);

  // Notes, payment method, status, reminders
  const [paymentMethodId, setPaymentMethodId] = useState<string | undefined>(undefined);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [showQuickAddPm, setShowQuickAddPm] = useState(false);
  const [newPmName, setNewPmName] = useState('');
  const [newPmIcon, setNewPmIcon] = useState('credit_score');
  const [newPmColor, setNewPmColor] = useState<CategoryColorKey>('mint');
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

  useScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmDelete(false);
    setShowQuickAddPm(false);
    setNewPmName('');
    setNewPmIcon('credit_score');
    setNewPmColor('mint');
    const today = getTodayIso();

    if (editingItem) {
      const normalizedCycle: BillingCycle = isInstallmentCycle(editingItem.cycle)
        ? 'installment'
        : editingItem.cycle;

      setServiceInput(editingItem.name);
      setWebsiteInput(editingItem.website || '');
      setAmountInput(String(editingItem.amount));
      setItemCurrency(editingItem.currency || currency);
      setCycle(normalizedCycle);
      setCategoryId(editingItem.categoryId);
      setLogoMode(editingItem.logoMode || 'auto');
      setPaymentMethodId(editingItem.paymentMethodId);
      setPaymentMethod(editingItem.paymentMethod || '');
      setNotes(editingItem.notes || '');
      setReminderEnabled(editingItem.reminderEnabled !== false);
      setReminderDays(
        typeof editingItem.reminderDaysBefore === 'number'
          ? Math.max(0, Math.min(30, editingItem.reminderDaysBefore))
          : isPrepaidCycle(normalizedCycle)
          ? 7
          : 1
      );

      if (renewMode && isPrepaidCycle(normalizedCycle)) {
        const months = editingItem.prepaidDurationMonths || 6;
        const matchedPreset: PrepaidPreset =
          months === 1 || months === 3 || months === 6 || months === 12
            ? (String(months) as PrepaidPreset)
            : '6';
        const nextEnd = addMonthsClamped(today, Number(matchedPreset));
        setStartDate(today);
        setEndDate(nextEnd);
        setRenewalDate(nextEnd);
        setPrepaidPreset(matchedPreset);
        setStatus('active');
        setStartDateTouched(true);
      } else {
        const effStart = getEffectiveStartDate(editingItem);
        const effEnd = getEffectiveEndDate(editingItem) || '';
        setStartDate(effStart);
        setEndDate(effEnd);
        setRenewalDate(editingItem.renewalDate || effStart);
        setStatus(editingItem.status || 'active');
        setStartDateTouched(true);

        if (isPrepaidCycle(normalizedCycle)) {
          const dm = editingItem.prepaidDurationMonths;
          if (dm === 1 || dm === 3 || dm === 6 || dm === 12) {
            setPrepaidPreset(String(dm) as PrepaidPreset);
          } else {
            setPrepaidPreset('custom');
          }
        } else {
          setPrepaidPreset('6');
        }
      }

      if (editingItem.customBadge) {
        setCustomEmoji(editingItem.customBadge.emoji);
        const matchedToken = resolveBadgeTokenFromHex(editingItem.customBadge.bgColor);
        const foundIdx = matchedToken
          ? CUSTOM_BADGE_COLORS.findIndex((c) => c.id === matchedToken.id)
          : CUSTOM_BADGE_COLORS.findIndex((c) => c.bg === editingItem.customBadge?.bgColor);
        setCustomColorIdx(foundIdx >= 0 ? foundIdx : 0);
      } else {
        setCustomEmoji('💳');
        setCustomColorIdx(0);
      }

      const initTotalInst =
        editingItem.totalInstallments !== undefined ? String(editingItem.totalInstallments) : '4';
      const initPaidInst =
        editingItem.paidInstallments !== undefined ? String(editingItem.paidInstallments) : '0';
      setTotalInstInput(initTotalInst);
      setPaidInstInput(initPaidInst);
      setTotalDebtInput(
        editingItem.totalDebtAmount !== undefined
          ? String(editingItem.totalDebtAmount)
          : String(round2(editingItem.amount * (parseInt(initTotalInst, 10) || 4)))
      );
      setPaidDebtInput(
        editingItem.paidDebtAmount !== undefined
          ? String(editingItem.paidDebtAmount)
          : String(round2(editingItem.amount * (parseInt(initPaidInst, 10) || 0)))
      );
    } else {
      setServiceInput('');
      setWebsiteInput('');
      setAmountInput('');
      setItemCurrency(currency);
      setCycle(defaultCategoryId === 'debts' ? 'installment' : 'monthly');
      setCategoryId(defaultCategoryId || 'streaming');
      setStartDate(today);
      setEndDate('');
      setRenewalDate(today);
      setStartDateTouched(false);
      setPrepaidPreset('6');
      setLogoMode('auto');
      setCustomEmoji('💳');
      setCustomColorIdx(0);
      setPaymentMethodId(undefined);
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
  }, [isOpen, editingItem, renewMode, defaultCategoryId, currency]);

  const resolved = useMemo(
    () => resolveBrand(serviceInput, websiteInput),
    [serviceInput, websiteInput]
  );

  const quickSuggestions = useMemo(() => searchBrands(serviceInput, 14), [serviceInput]);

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
      handleCycleChange('installment');
    }
  };

  const handleCycleChange = (nextCycle: BillingCycle) => {
    hapticLight();
    setCycle(nextCycle);

    if (nextCycle === 'installment') {
      if (categories.some((c) => c.id === 'debts')) {
        setCategoryId('debts');
      }
      const synced = syncInstallmentOnMonthlyChange(amountInput, totalInstInput, paidInstInput);
      if (synced) {
        setTotalDebtInput(synced.totalDebt);
        setPaidDebtInput(synced.paidDebt);
      }
    } else if (nextCycle === 'prepaid') {
      const months = prepaidPreset === 'custom' ? 6 : Number(prepaidPreset);
      if (prepaidPreset === 'custom' && !endDate) {
        setPrepaidPreset('6');
      }
      const baseStart = startDate || getTodayIso();
      const computedEnd = endDate && endDate > baseStart ? endDate : addMonthsClamped(baseStart, months);
      setEndDate(computedEnd);
      setRenewalDate(computedEnd);
      if (!editingItem) {
        setReminderDays(7);
      }
    }
  };

  // --- Reactive Installment Handlers ---
  const handleAmountInputChange = (val: string) => {
    setAmountInput(val);
    if (cycle === 'installment') {
      const synced = syncInstallmentOnMonthlyChange(val, totalInstInput, paidInstInput);
      if (synced) {
        setTotalDebtInput(synced.totalDebt);
        setPaidDebtInput(synced.paidDebt);
      } else if (val.trim() === '') {
        setTotalDebtInput('');
        setPaidDebtInput('');
      }
    }
  };

  const handleInstallmentCountChange = (nextTotalStr: string, nextPaidStr: string) => {
    const synced = syncInstallmentOnCountChange(amountInput, nextTotalStr, nextPaidStr);
    setTotalInstInput(synced.totalInst);
    setPaidInstInput(synced.paidInst);
    if (synced.totalDebt !== undefined) setTotalDebtInput(synced.totalDebt);
    if (synced.paidDebt !== undefined) setPaidDebtInput(synced.paidDebt);
  };

  const handleTotalDebtInputChange = (val: string) => {
    setTotalDebtInput(val);
    const synced = syncInstallmentOnTotalAmountChange(val, totalInstInput, paidInstInput);
    if (synced) {
      setAmountInput(synced.monthlyAmount);
      setPaidDebtInput(synced.paidDebt);
    }
  };

  const parsedTotalInst = Math.max(1, parseInt(totalInstInput, 10) || 1);
  const parsedPaidInst = Math.max(0, Math.min(parsedTotalInst, parseInt(paidInstInput, 10) || 0));

  const stepTotalInstallments = (delta: number) => {
    hapticLight();
    const nextTotal = Math.max(1, Math.min(120, parsedTotalInst + delta));
    const nextPaid = Math.min(parsedPaidInst, nextTotal);
    handleInstallmentCountChange(String(nextTotal), String(nextPaid));
  };

  const stepPaidInstallments = (delta: number) => {
    hapticLight();
    const nextPaid = Math.max(0, Math.min(parsedTotalInst, parsedPaidInst + delta));
    handleInstallmentCountChange(String(parsedTotalInst), String(nextPaid));
  };

  // --- Prepaid & Date Handlers ---
  const handleStartDateChange = (nextStart: string) => {
    setStartDate(nextStart);
    setStartDateTouched(true);
    if (cycle === 'prepaid') {
      if (prepaidPreset !== 'custom') {
        const nextEnd = addMonthsClamped(nextStart, Number(prepaidPreset));
        setEndDate(nextEnd);
        setRenewalDate(nextEnd);
      } else if (endDate && endDate < nextStart) {
        setEndDate(nextStart);
        setRenewalDate(nextStart);
      }
    } else if (!editingItem && cycle === 'installment') {
      setRenewalDate(nextStart);
    }
  };

  const handleRenewalDateChange = (nextRenewal: string) => {
    setRenewalDate(nextRenewal);
    if (!editingItem && !startDateTouched && nextRenewal < startDate) {
      setStartDate(nextRenewal);
    }
  };

  const handlePrepaidPresetSelect = (preset: PrepaidPreset) => {
    hapticLight();
    setPrepaidPreset(preset);
    if (preset !== 'custom') {
      const baseStart = startDate || getTodayIso();
      const nextEnd = addMonthsClamped(baseStart, Number(preset));
      setEndDate(nextEnd);
      setRenewalDate(nextEnd);
    }
  };

  const handleEndDateChange = (nextEnd: string) => {
    setEndDate(nextEnd);
    if (cycle === 'prepaid') {
      setPrepaidPreset('custom');
      setRenewalDate(nextEnd);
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

  const handleQuickAddPaymentMethod = () => {
    const cleaned = newPmName.trim();
    if (!cleaned || !onAddPaymentMethod) return;
    const created = onAddPaymentMethod({
      nameAr: cleaned,
      nameEn: cleaned,
      icon: newPmIcon,
      color: newPmColor,
    });
    setPaymentMethodId(created.id);
    setPaymentMethod(cleaned);
    setNewPmName('');
    setShowQuickAddPm(false);
    hapticSuccess();
  };

  const effectivePrepaidEnd =
    cycle === 'prepaid'
      ? endDate ||
        addMonthsClamped(
          startDate || getTodayIso(),
          prepaidPreset === 'custom' ? 6 : Number(prepaidPreset)
        )
      : '';
  const prepaidDaysLeftPreview =
    cycle === 'prepaid' && effectivePrepaidEnd
      ? Math.max(0, daysBetweenIso(getTodayIso(), effectivePrepaidEnd))
      : 0;

  const installmentFinalDate =
    cycle === 'installment'
      ? addMonthsClamped(startDate || getTodayIso(), Math.max(0, parsedTotalInst - 1))
      : '';
  const installmentRemainingCount = Math.max(0, parsedTotalInst - parsedPaidInst);
  const parsedTotalDebtNum = parseFloat(totalDebtInput.replace(/,/g, ''));
  const parsedPaidDebtNum = parseFloat(paidDebtInput.replace(/,/g, ''));
  const installmentRemainingAmt = Math.max(
    0,
    round2(
      (Number.isFinite(parsedTotalDebtNum) ? parsedTotalDebtNum : 0) -
        (Number.isFinite(parsedPaidDebtNum) ? parsedPaidDebtNum : 0)
    )
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = serviceInput.trim();
    const parsedAmount = parseFloat(amountInput.replace(/,/g, ''));
    if (!cleanedName || !Number.isFinite(parsedAmount) || parsedAmount <= 0) return;

    const today = getTodayIso();
    const finalStartDate = startDate || today;
    const finalDomain = resolved.domain || websiteInput.trim() || undefined;
    const totalInst = Math.max(1, parseInt(totalInstInput, 10) || 1);
    const paidInst = Math.max(0, Math.min(totalInst, parseInt(paidInstInput, 10) || 0));
    const parsedTotalDebt = parseFloat(totalDebtInput.replace(/,/g, ''));
    const parsedPaidDebt = parseFloat(paidDebtInput.replace(/,/g, ''));

    let finalEndDate: string | undefined = endDate || undefined;
    let finalRenewalDate = renewalDate || finalStartDate;
    let finalDurationMonths: number | undefined = undefined;

    if (cycle === 'prepaid') {
      finalDurationMonths =
        prepaidPreset === 'custom' ? undefined : Number(prepaidPreset);
      finalEndDate =
        endDate ||
        addMonthsClamped(finalStartDate, finalDurationMonths || 6);
      finalRenewalDate = finalEndDate;
    } else if (cycle === 'installment') {
      finalEndDate = addMonthsClamped(finalStartDate, totalInst - 1);
    }

    const selectedPmObj = paymentMethodId
      ? paymentMethods.find((pm) => pm.id === paymentMethodId)
      : undefined;
    const resolvedPaymentLabel = selectedPmObj
      ? getPaymentMethodName(selectedPmObj, lang)
      : paymentMethod.trim() || undefined;

    const payload: Omit<SubscriptionItem, 'id' | 'createdAt'> = {
      name: cleanedName,
      website: finalDomain,
      amount: round2(parsedAmount),
      currency: itemCurrency,
      cycle,
      categoryId,
      startDate: finalStartDate,
      endDate: finalEndDate,
      prepaidDurationMonths: finalDurationMonths,
      renewalDate: finalRenewalDate,
      logoMode,
      brandColor: resolved.bgColor,
      brandTextColor: resolved.textColor,
      brandShort: resolved.short,
      status: renewMode ? 'active' : status,
      paymentMethodId: selectedPmObj?.id,
      paymentMethod: resolvedPaymentLabel,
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
      ...(cycle === 'installment'
        ? {
            totalDebtAmount:
              Number.isFinite(parsedTotalDebt) && parsedTotalDebt > 0
                ? round2(parsedTotalDebt)
                : round2(parsedAmount * totalInst),
            paidDebtAmount:
              Number.isFinite(parsedPaidDebt) && parsedPaidDebt >= 0
                ? round2(parsedPaidDebt)
                : round2(parsedAmount * paidInst),
            totalInstallments: totalInst,
            paidInstallments: paidInst,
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

  const sheetHeading = renewMode
    ? t.renewPrepaidTitle
    : editingItem
    ? t.editSubscription
    : t.addSubscription;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-[2px] animate-backdrop-enter overscroll-none touch-none"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheet-title"
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md max-h-[92vh] overflow-y-auto overscroll-contain touch-pan-y no-scrollbar rounded-t-2xl bg-light-surface-container-lowest dark:bg-dark-card p-5 pb-8 shadow-2xl dark:shadow-none border-t border-light-outline-variant dark:border-dark-border flex flex-col gap-5 animate-sheet-enter"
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
              {sheetHeading}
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
            {/* Service Search Input + Offline Brand Library */}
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

              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus-within:border-light-primary dark:focus-within:border-dark-on-surface transition-colors">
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
                      className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-low dark:bg-dark-card-low hover:bg-light-surface-container dark:hover:bg-dark-card-high border border-light-outline-variant dark:border-dark-border font-label text-[11px] text-light-on-surface dark:text-dark-on-surface transition-colors"
                    >
                      {preset.localLogo ? (
                        <img
                          src={preset.localLogo}
                          alt=""
                          className="w-4 h-4 rounded-[4px] object-contain shrink-0"
                        />
                      ) : (
                        <span
                          className="w-4 h-4 rounded-[4px] inline-flex items-center justify-center text-[8px] font-bold shrink-0 overflow-hidden"
                          style={{ backgroundColor: preset.bgColor, color: preset.textColor }}
                        >
                          <img
                            src={getFaviconUrl(preset.domain)}
                            alt=""
                            className="w-full h-full object-contain bg-white"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                          />
                        </span>
                      )}
                      <span>{lang === 'ar' ? preset.nameAr : preset.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {logoMode === 'custom' && (
                <div className="animate-popover-enter p-3 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border flex flex-col gap-3 mt-1">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {t.chooseEmoji}
                      </span>
                      <button
                        type="button"
                        onClick={() => customEmojiInputRef.current?.focus()}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border font-label text-[10.5px] font-semibold text-light-on-surface dark:text-dark-on-surface"
                      >
                        <AppIcon name="smile_plus" size={12} />
                        <span>{t.customEmojiLabel}</span>
                      </button>
                    </div>

                    {/* Open Custom Emoji Keyboard Input */}
                    <div className="flex items-center gap-2 mb-2.5">
                      <span className="w-9 h-9 rounded-lg bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center text-lg shrink-0">
                        {customEmoji}
                      </span>
                      <input
                        ref={customEmojiInputRef}
                        type="text"
                        defaultValue=""
                        onChange={(e) => {
                          const picked = extractLastGrapheme(e.target.value);
                          if (picked) {
                            setCustomEmoji(picked);
                            e.currentTarget.value = '';
                          }
                        }}
                        placeholder={t.customEmojiPlaceholder}
                        aria-label={t.customEmojiLabel}
                        className="flex-1 min-w-0 rounded-lg bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border focus:border-light-primary dark:focus:border-dark-on-surface focus:ring-0 font-body text-[12px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant px-3 py-2"
                      />
                    </div>

                    {/* Expanded 32-Emoji Curated Grid */}
                    <div className="grid grid-cols-8 gap-1.5">
                      {CUSTOM_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => {
                            hapticLight();
                            setCustomEmoji(em);
                          }}
                          className={`h-8 rounded-lg inline-flex items-center justify-center text-base transition-transform ${
                            customEmoji === em
                              ? 'bg-light-primary/15 dark:bg-white/15 ring-2 ring-light-primary dark:ring-dark-on-surface scale-105'
                              : 'bg-light-surface-container-lowest dark:bg-dark-card'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="block font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2">
                      {t.chooseColor}
                    </span>
                    <div className="grid grid-cols-7 gap-2 justify-items-center py-0.5">
                      {CUSTOM_BADGE_COLORS.map((col, idx) => {
                        const selected = customColorIdx === idx;
                        return (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() => {
                              hapticLight();
                              setCustomColorIdx(idx);
                            }}
                            className={`w-8 h-8 rounded-full inline-flex items-center justify-center transition-transform ${col.swatchBg} ${
                              selected
                                ? 'ring-2 ring-light-primary dark:ring-dark-on-surface ring-offset-2 ring-offset-light-surface-container-low dark:ring-offset-dark-card-low scale-110'
                                : 'border border-black/10 dark:border-white/10 hover:scale-105'
                            }`}
                            aria-label={col.id}
                            aria-pressed={selected}
                          >
                            {selected && (
                              <AppIcon
                                name="check"
                                size={14}
                                strokeWidth={2.8}
                                className={col.checkText}
                              />
                            )}
                          </button>
                        );
                      })}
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
                  {cycle === 'installment'
                    ? t.installmentAmount
                    : cycle === 'prepaid'
                    ? t.prepaidAmountLabel
                    : t.amount}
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

              <div className="flex items-baseline justify-between gap-3 px-4 py-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus-within:border-light-primary dark:focus-within:border-dark-on-surface">
                <input
                  id="price-input"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  inputMode="decimal"
                  dir="ltr"
                  value={amountInput}
                  onChange={(e) => handleAmountInputChange(e.target.value)}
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

            {/* Flexible 6-Cycle Selector */}
            <section className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.billingCycle}
              </span>
              <div
                role="tablist"
                aria-label={t.billingCycle}
                className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-light-surface-container dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border"
              >
                {(
                  [
                    { id: 'monthly', label: t.cycleMonthly },
                    { id: 'quarterly', label: t.cycleQuarterly },
                    { id: 'semi_annual', label: t.cycleSemiAnnual },
                    { id: 'yearly', label: t.cycleYearly },
                    { id: 'installment', label: t.cycleDebt },
                    { id: 'prepaid', label: t.cyclePrepaid },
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
                      className={`py-2 px-1.5 rounded-xl text-center transition-all ${
                        active
                          ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm font-semibold'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      <span className="font-label text-[11px] sm:text-[12px] leading-tight block truncate">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Installment Plan Details (Instant Reactive Math) */}
            {cycle === 'installment' && (
              <section className="animate-popover-enter rounded-xl bg-coral-tint-light/55 dark:bg-dark-card-low border border-coral/20 dark:border-coral-dark/30 p-4 flex flex-col gap-3.5 text-center">
                <div className="flex items-center justify-center gap-2 text-coral-light dark:text-coral-dark">
                  <AppIcon name="credit_score" size={17} />
                  <span className="font-title text-title-md">{t.paymentPlanDetails}</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Total Installments Stepper + Editable Input */}
                  <div className="flex flex-col items-center">
                    <label
                      htmlFor="total-installments-input"
                      className="block w-full text-center font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5"
                    >
                      {t.totalInstallments}
                    </label>
                    <div
                      dir="ltr"
                      className="w-full flex items-center justify-between gap-1 p-1 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border"
                    >
                      <button
                        type="button"
                        onClick={() => stepTotalInstallments(-1)}
                        disabled={parsedTotalInst <= 1}
                        aria-label="Decrease total installments"
                        className="w-8 h-8 rounded-lg bg-light-surface-container-low dark:bg-dark-card-low inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface disabled:opacity-35 active:scale-90 transition-transform shrink-0"
                      >
                        <AppIcon name="remove" size={15} />
                      </button>
                      <input
                        id="total-installments-input"
                        type="number"
                        min="1"
                        max="120"
                        inputMode="numeric"
                        dir="ltr"
                        value={totalInstInput}
                        onChange={(e) => handleInstallmentCountChange(e.target.value, paidInstInput)}
                        className="w-full min-w-0 bg-transparent border-none focus:ring-0 p-0 text-center font-num font-bold text-body-md text-light-on-surface dark:text-dark-on-surface tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => stepTotalInstallments(1)}
                        disabled={parsedTotalInst >= 120}
                        aria-label="Increase total installments"
                        className="w-8 h-8 rounded-lg bg-light-surface-container-low dark:bg-dark-card-low inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface disabled:opacity-35 active:scale-90 transition-transform shrink-0"
                      >
                        <AppIcon name="add" size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Paid Installments Stepper + Editable Input */}
                  <div className="flex flex-col items-center">
                    <label
                      htmlFor="paid-installments-input"
                      className="block w-full text-center font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5"
                    >
                      {t.paidInstallments}
                    </label>
                    <div
                      dir="ltr"
                      className="w-full flex items-center justify-between gap-1 p-1 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border"
                    >
                      <button
                        type="button"
                        onClick={() => stepPaidInstallments(-1)}
                        disabled={parsedPaidInst <= 0}
                        aria-label="Decrease paid installments"
                        className="w-8 h-8 rounded-lg bg-light-surface-container-low dark:bg-dark-card-low inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface disabled:opacity-35 active:scale-90 transition-transform shrink-0"
                      >
                        <AppIcon name="remove" size={15} />
                      </button>
                      <input
                        id="paid-installments-input"
                        type="number"
                        min="0"
                        max={parsedTotalInst}
                        inputMode="numeric"
                        dir="ltr"
                        value={paidInstInput}
                        onChange={(e) => handleInstallmentCountChange(totalInstInput, e.target.value)}
                        className="w-full min-w-0 bg-transparent border-none focus:ring-0 p-0 text-center font-num font-bold text-body-md text-light-on-surface dark:text-dark-on-surface tabular-nums [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => stepPaidInstallments(1)}
                        disabled={parsedPaidInst >= parsedTotalInst}
                        aria-label="Increase paid installments"
                        className="w-8 h-8 rounded-lg bg-light-surface-container-low dark:bg-dark-card-low inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface disabled:opacity-35 active:scale-90 transition-transform shrink-0"
                      >
                        <AppIcon name="add" size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Total Plan Amount (Reactive bi-directional sync) */}
                  <div className="flex flex-col items-center">
                    <label
                      htmlFor="total-debt-input"
                      className="block w-full text-center font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5"
                    >
                      {t.totalPlanAmount} ({itemSym})
                    </label>
                    <input
                      id="total-debt-input"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      dir="ltr"
                      value={totalDebtInput}
                      onChange={(e) => handleTotalDebtInputChange(e.target.value)}
                      placeholder="1800"
                      className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border font-num text-body-md text-center text-light-on-surface dark:text-dark-on-surface px-3 py-2 tabular-nums"
                    />
                  </div>

                  {/* Paid So Far (Preserves decimal typing cleanly) */}
                  <div className="flex flex-col items-center">
                    <label
                      htmlFor="paid-debt-input"
                      className="block w-full text-center font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1.5"
                    >
                      {t.paidSoFar} ({itemSym})
                    </label>
                    <input
                      id="paid-debt-input"
                      type="number"
                      step="0.01"
                      min="0"
                      inputMode="decimal"
                      dir="ltr"
                      value={paidDebtInput}
                      onChange={(e) => setPaidDebtInput(e.target.value)}
                      placeholder="0"
                      className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border font-num text-body-md text-center text-light-on-surface dark:text-dark-on-surface px-3 py-2 tabular-nums"
                    />
                  </div>
                </div>

                {/* Live Remaining & Final Installment Date Summary */}
                <div className="flex flex-col gap-1 pt-2 border-t border-coral/15 dark:border-dark-border text-[11px] font-label text-coral-light dark:text-coral-dark tabular-nums">
                  <span>
                    {t.installmentRemainingSummary(
                      installmentRemainingCount,
                      formatMoney(installmentRemainingAmt, itemCurrency, lang)
                    )}
                  </span>
                  {installmentFinalDate && (
                    <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {t.installmentFinalDateLabel(formatFullDate(installmentFinalDate, lang))}
                    </span>
                  )}
                </div>
              </section>
            )}

            {/* Prepaid / Fixed-Term Pass Details */}
            {cycle === 'prepaid' && (
              <section className="animate-popover-enter rounded-xl bg-blue-tint-light/60 dark:bg-dark-card-low border border-blue/20 dark:border-blue-dark/30 p-4 flex flex-col gap-3.5">
                <div className="flex items-center justify-center gap-2 text-blue-light dark:text-blue-dark">
                  <AppIcon name="hourglass_top" size={17} />
                  <span className="font-title text-title-md">{t.prepaidPlanDetails}</span>
                </div>

                {/* Duration Presets */}
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {t.durationLabel}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: '1', label: t.duration1Month },
                        { id: '3', label: t.duration3Months },
                        { id: '6', label: t.duration6Months },
                        { id: '12', label: t.duration1Year },
                        { id: 'custom', label: t.durationCustom },
                      ] as const
                    ).map((opt) => {
                      const active = prepaidPreset === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handlePrepaidPresetSelect(opt.id)}
                          className={`px-3 py-1.5 rounded-full font-label text-[11px] font-semibold transition-all ${
                            active
                              ? 'bg-blue text-white dark:bg-blue-dark dark:text-[#0B1F3F] shadow-xs dark:shadow-none'
                              : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-border'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Purchase / Start Date + Expiration Date */}
                <div className="grid grid-cols-1 gap-2.5">
                  <div className="relative flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border">
                    <div className="flex items-center gap-2">
                      <AppIcon name="calendar_today" size={16} className="text-blue-light dark:text-blue-dark" />
                      <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                        {t.purchaseDateLabel}
                      </span>
                    </div>
                    <div className="relative flex items-center">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {formatFullDate(startDate, lang)}
                      </span>
                      <input
                        type="date"
                        aria-label={t.purchaseDateLabel}
                        value={startDate}
                        onChange={(e) => handleStartDateChange(e.target.value)}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                    </div>
                  </div>

                  <div className="relative flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border">
                    <div className="flex items-center gap-2">
                      <AppIcon name="event_available" size={16} className="text-blue-light dark:text-blue-dark" />
                      <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                        {t.endDateLabel}
                      </span>
                    </div>
                    <div className="relative flex items-center">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                        {formatFullDate(effectivePrepaidEnd, lang)}
                      </span>
                      <input
                        type="date"
                        aria-label={t.endDateLabel}
                        min={startDate}
                        value={effectivePrepaidEnd}
                        onChange={(e) => handleEndDateChange(e.target.value)}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Prepaid Reference Summary */}
                <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card px-3 py-2.5 flex flex-col gap-1 border border-light-outline-variant dark:border-dark-border">
                  <p className="font-label text-[12px] font-semibold text-blue-light dark:text-blue-dark tabular-nums">
                    {Number.isFinite(parsedAmountPreview) && parsedAmountPreview > 0
                      ? `${t.paidUpfrontBadge(formatMoney(parsedAmountPreview, itemCurrency, lang))} • `
                      : ''}
                    {t.expiresOnLabel(formatFullDate(effectivePrepaidEnd, lang))} •{' '}
                    {prepaidDaysLeftPreview === 0
                      ? t.expiresTodayLabel
                      : t.daysLeftLabel(prepaidDaysLeftPreview)}
                  </p>
                  <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                    {t.prepaidZeroMonthlyHint}
                  </p>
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
                          ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface shadow-sm dark:shadow-none'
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

            {/* Lifecycle Dates (Non-Prepaid: Start Date + Billing Date + Optional End Date) */}
            {cycle !== 'prepaid' && (
              <section className="flex flex-col gap-2.5">
                {/* Start Date */}
                <div className="relative flex items-center justify-between px-4 py-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border">
                  <div className="flex items-center gap-3">
                    <AppIcon
                      name="date_range"
                      size={18}
                      className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    />
                    <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                      {t.startDateLabel}
                    </span>
                  </div>
                  <div className="relative flex items-center gap-1.5">
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {formatFullDate(startDate, lang)}
                    </span>
                    <input
                      type="date"
                      aria-label={t.startDateLabel}
                      value={startDate}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                  </div>
                </div>

                {/* Next Renewal / Billing Date */}
                <div className="relative flex items-center justify-between px-4 py-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border">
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
                      onChange={(e) => handleRenewalDateChange(e.target.value)}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                  </div>
                </div>

                {/* Optional End Date for Recurring Plans */}
                {cycle !== 'installment' && (
                  <div className="relative flex items-center justify-between px-4 py-3 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/80 dark:border-dark-border">
                    <div className="flex items-center gap-3 min-w-0">
                      <AppIcon
                        name="event_available"
                        size={18}
                        className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      />
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {t.endDateOptionalLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {endDate && (
                        <button
                          type="button"
                          onClick={() => setEndDate('')}
                          className="relative z-10 px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-dark-card-high font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        >
                          {t.clearDateBtn}
                        </button>
                      )}
                      <div className="relative flex items-center">
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                          {endDate ? formatFullDate(endDate, lang) : '—'}
                        </span>
                        <input
                          type="date"
                          aria-label={t.endDateOptionalLabel}
                          min={startDate}
                          value={endDate}
                          onChange={(e) => handleEndDateChange(e.target.value)}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Per-Subscription Notification Toggle Switch + Stepper */}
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
                      ? 'bg-light-primary dark:bg-dark-on-surface'
                      : 'bg-light-outline-variant dark:bg-dark-card-high'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-dark-surface shadow-sm dark:shadow-none transition-transform duration-200 ${
                      reminderEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {reminderEnabled && (
                <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant/50 dark:border-dark-border">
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
                              ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
                              : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-border'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {cycle === 'prepaid' ? t.customDaysLabelExpiry : t.customDaysLabel}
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

            {/* Optional Payment Method — Single-Row Horizontal Pill Selector + Quick Add */}
            <section className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.paymentMethodOptionalLabel}
              </span>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                {paymentMethods.map((pm) => {
                  const selected = paymentMethodId === pm.id;
                  const token = getCategoryTheme(pm.color);
                  const pmLabel = getPaymentMethodName(pm, lang);
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        hapticLight();
                        if (selected) {
                          setPaymentMethodId(undefined);
                          setPaymentMethod('');
                        } else {
                          setPaymentMethodId(pm.id);
                          setPaymentMethod(pmLabel);
                        }
                      }}
                      className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 transition-all whitespace-nowrap ${
                        selected
                          ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface shadow-sm dark:shadow-none'
                          : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-border'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          selected ? 'bg-mint-dark dark:bg-mint-light' : token.swatchBg
                        }`}
                      />
                      <AppIcon name={pm.icon} size={14} className={selected ? '' : token.badgeText} />
                      <span className="font-label text-label-md">{pmLabel}</span>
                    </button>
                  );
                })}

                {onAddPaymentMethod && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticLight();
                      setShowQuickAddPm((v) => !v);
                    }}
                    aria-expanded={showQuickAddPm}
                    aria-label={t.addPaymentMethodTitle}
                    className={`shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full border transition-all active:scale-95 ${
                      showQuickAddPm
                        ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-dark-on-surface dark:text-dark-surface dark:border-dark-on-surface'
                        : 'bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface border-dashed border-light-outline dark:border-dark-border'
                    }`}
                  >
                    <AppIcon name={showQuickAddPm ? 'close' : 'add'} size={16} strokeWidth={2.4} />
                  </button>
                )}
              </div>

              {showQuickAddPm && onAddPaymentMethod && (
                <div className="animate-popover-enter p-3.5 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border flex flex-col gap-3 mt-1">
                  <p className="font-label text-[12px] font-bold text-light-on-surface dark:text-dark-on-surface">
                    {t.addPaymentMethodTitle}
                  </p>
                  <input
                    type="text"
                    value={newPmName}
                    onChange={(e) => setNewPmName(e.target.value)}
                    placeholder={t.paymentMethodNamePlaceholder}
                    className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border focus:border-light-primary dark:focus:border-dark-on-surface focus:ring-0 font-body text-[13px] text-light-on-surface dark:text-dark-on-surface px-3.5 py-2"
                  />
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                    {PAYMENT_METHOD_ICON_OPTIONS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => {
                          hapticLight();
                          setNewPmIcon(ic);
                        }}
                        className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 border transition-colors ${
                          newPmIcon === ic
                            ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface border-light-primary dark:border-dark-on-surface'
                            : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border'
                        }`}
                      >
                        <AppIcon name={ic} size={16} />
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-2 justify-items-center py-0.5">
                    {CATEGORY_COLOR_KEYS.map((colKey) => {
                      const token = getCategoryTheme(colKey);
                      const selected = newPmColor === colKey;
                      return (
                        <button
                          key={colKey}
                          type="button"
                          onClick={() => {
                            hapticLight();
                            setNewPmColor(colKey);
                          }}
                          aria-label={colKey}
                          aria-pressed={selected}
                          className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-transform ${token.swatchBg} ${
                            selected
                              ? 'ring-2 ring-light-primary dark:ring-dark-on-surface ring-offset-2 ring-offset-light-surface-container-low dark:ring-offset-dark-card-low scale-110'
                              : 'border border-black/10 dark:border-white/10 hover:scale-105'
                          }`}
                        >
                          {selected && (
                            <AppIcon name="check" size={13} strokeWidth={2.8} className={token.checkText} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={!newPmName.trim()}
                    onClick={handleQuickAddPaymentMethod}
                    className="w-full rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface py-2.5 font-label text-[12px] font-semibold disabled:opacity-40 active:scale-95 transition-transform"
                  >
                    {t.savePaymentMethod}
                  </button>
                </div>
              )}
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
                className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border focus:border-light-primary dark:focus:border-dark-on-surface focus:ring-0 font-body text-body-md text-light-on-surface dark:text-dark-on-surface px-3.5 py-2.5 resize-none"
              />
            </section>

            {/* Edit Mode Utilities */}
            {editingItem && !renewMode && (
              <section className="flex flex-col gap-2">
                {onTogglePaidCurrentMonth && cycle !== 'prepaid' && (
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
                      ? 'bg-amber-tint-light text-amber-light dark:bg-amber-tint-dark dark:text-amber-dark border-amber/25 dark:border-amber-dark/30'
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
              {editingItem && !renewMode && onDelete && (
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
                      ? 'bg-coral text-white dark:bg-coral-dark dark:text-[#3B0B0C] shadow-md dark:shadow-none'
                      : 'bg-light-surface-container-low dark:bg-dark-card-low text-coral-light dark:text-coral-dark border border-coral/30 dark:border-coral-dark/30'
                  }`}
                >
                  <AppIcon name="delete" size={17} />
                  <span>{confirmDelete ? t.confirmDelete : t.deleteItem}</span>
                </button>
              )}

              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface px-6 py-4 shadow-md dark:shadow-none transition-transform active:scale-95"
              >
                <span className="font-label text-label-lg">
                  {renewMode ? t.renewBtn : editingItem ? t.saveChanges : t.saveAdd}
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

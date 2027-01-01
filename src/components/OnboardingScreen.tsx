import React, { useRef, useState } from 'react';
import type { Language } from '../types';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import {
  formatMoney,
  getMonthName,
  getTranslations,
  isRtlLanguage,
  LANGUAGES,
} from '../utils/i18n';
import { requestNotificationPermission } from '../utils/notifications';
import { AppIcon } from './AppIcon';

interface OnboardingScreenProps {
  lang: Language;
  onToggleLanguage: (lang: Language) => void;
  onGetStarted: () => void;
}

const SLIDE_COUNT = 4; // Slide 0: Language Picker + Slides 1..3: Flagship feature cards

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  lang,
  onToggleLanguage,
  onGetStarted,
}) => {
  const t = getTranslations(lang);
  const isRtl = isRtlLanguage(lang);
  const [step, setStep] = useState(0);
  const [notifStatus, setNotifStatus] = useState<'idle' | 'granted' | 'denied'>('idle');
  const touchStartX = useRef<number | null>(null);

  const goNext = () => {
    hapticLight();
    if (step < SLIDE_COUNT - 1) {
      setStep((s) => s + 1);
    } else {
      hapticSuccess();
      onGetStarted();
    }
  };

  const goPrev = () => {
    if (step > 0) {
      hapticLight();
      setStep((s) => s - 1);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 42) return;
    if (isRtl) {
      if (dx > 0 && step < SLIDE_COUNT - 1) setStep((s) => s + 1);
      else if (dx < 0 && step > 0) setStep((s) => s - 1);
    } else {
      if (dx < 0 && step < SLIDE_COUNT - 1) setStep((s) => s + 1);
      else if (dx > 0 && step > 0) setStep((s) => s - 1);
    }
  };

  const handleGrantNotifications = async () => {
    hapticLight();
    const ok = await requestNotificationPermission({ language: lang });
    setNotifStatus(ok ? 'granted' : 'denied');
    if (ok) hapticSuccess();
  };

  const demoMonthLabel = `${getMonthName(11, lang)} 2026`;

  return (
    <div
      className="min-h-screen bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface px-5 pt-safe-top pb-10 flex flex-col justify-between max-w-md mx-auto select-none"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Bar */}
      <header className="grid grid-cols-[1fr_auto_1fr] items-center">
        <div className="flex items-center gap-2">
          <img
            src="/icon-192.png"
            alt="Rebill"
            className="w-8 h-8 rounded-lg shadow-sm"
          />
          <span className="font-headline font-num text-title-md">Rebill</span>
        </div>
        <div />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              hapticLight();
              onGetStarted();
            }}
            className="px-3 py-1.5 rounded-full font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            {t.onbSkip}
          </button>
        </div>
      </header>

      {/* Active Slide Content */}
      <main
        key={`${step}-${lang}`}
        className="flex-1 flex flex-col items-center justify-center gap-6 my-5 animate-popover-enter"
      >
        {step === 0 && (
          <div className="w-full flex flex-col items-center gap-5">
            <div className="flex flex-col items-center text-center gap-2">
              <div className="w-16 h-16 rounded-[18px] overflow-hidden shadow-md border border-black/10 dark:border-white/10">
                <img src="/icon-192.png" alt="Rebill" className="w-full h-full object-cover" />
              </div>
              <span className="px-3 py-1 rounded-full accent-pill font-label text-[11px] font-semibold mt-1">
                {t.onbWelcomeBadge}
              </span>
              <h1 className="font-headline text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface">
                {t.onbChooseLangTitle}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs leading-relaxed">
                {t.onbChooseLangDesc}
              </p>
            </div>

            {/* Prominent 10-Language Native Script Picker */}
            <div className="w-full grid grid-cols-2 gap-2.5">
              {LANGUAGES.map((l) => {
                const active = l.code === lang;
                return (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      hapticLight();
                      onToggleLanguage(l.code);
                    }}
                    className={`flex items-center justify-between px-3.5 py-3 rounded-2xl border transition-all active:scale-[0.98] ${
                      active
                        ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface border-light-primary dark:border-dark-on-surface shadow-md dark:shadow-none'
                        : 'bg-light-surface-container-lowest dark:bg-dark-card text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-border hover:bg-light-surface-container-low dark:hover:bg-dark-card-low'
                    }`}
                  >
                    <div className="text-start min-w-0">
                      <p className="font-headline text-[14px] font-bold truncate">
                        {l.nativeName}
                      </p>
                      <p
                        className={`font-body text-[11px] truncate ${
                          active
                            ? 'opacity-80'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {l.englishName}
                      </p>
                    </div>
                    {active && <AppIcon name="check_circle" size={18} />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 1 && (
          <>
            <div className="w-full max-w-[300px] mx-auto pt-3 relative">
              <div className="absolute top-0 left-5 right-5 z-10 flex justify-between" aria-hidden="true">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={i} className="flex flex-col items-center">
                    <div className="w-2 h-4 rounded-full bg-gradient-to-b from-white via-light-outline to-light-on-surface-variant dark:from-[#3A3A40] dark:via-[#242428] dark:to-[#111111] border border-light-outline-variant dark:border-[#323236]" />
                    <div className="w-2.5 h-1 -mt-0.5 rounded-full bg-light-surface-container-high dark:bg-[#000000]" />
                  </div>
                ))}
              </div>
              <div className="rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none p-4 pt-6">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-headline text-title-md">{demoMonthLabel}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark font-num text-[11px] font-bold tabular-nums">
                    {formatMoney(148, 'SAR', lang, 0)}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2 items-center text-center">
                  <div className="h-10 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low flex items-center justify-center font-num text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    18
                  </div>
                  <div className="h-10 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low flex items-center justify-center">
                    <img src="/brands/chatgpt.png" alt="" className="w-7 h-7 rounded-sm object-contain" />
                  </div>
                  <div className="h-10 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low flex items-center justify-center font-num text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    20
                  </div>
                  <div className="h-10 rounded-xl bg-light-primary dark:bg-dark-on-surface text-light-on-primary dark:text-dark-surface flex items-center justify-center font-num text-body-sm font-bold shadow-sm dark:shadow-none">
                    24
                  </div>
                  <div className="h-10 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low flex items-center justify-center">
                    <img src="/brands/icloud.png" alt="" className="w-7 h-7 rounded-sm object-contain" />
                  </div>
                  <div className="h-10 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low flex items-center justify-center">
                    <img src="/brands/playstation.png" alt="" className="w-7 h-7 rounded-sm object-contain" />
                  </div>
                  <div className="h-10 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low flex items-center justify-center font-num text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    26
                  </div>
                  <div className="h-10 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low flex items-center justify-center">
                    <img src="/brands/tabby.png" alt="" className="w-7 h-7 rounded-sm object-contain" />
                  </div>
                  <div className="h-10 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low flex items-center justify-center font-num text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    28
                  </div>
                  <div className="h-10 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low flex items-center justify-center">
                    <img src="/brands/thmanyah.png" alt="" className="w-7 h-7 rounded-sm object-contain" />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center text-center gap-2.5 max-w-xs">
              <span className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-card-low font-label text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.onbSlide1Badge}
              </span>
              <h1 className="font-headline text-headline-lg-mobile">{t.onbSlide1Title}</h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                {t.onbSlide1Desc}
              </p>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="w-full max-w-[300px] mx-auto grid grid-cols-2 gap-2.5">
              <div className="col-span-2 rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-4 shadow-rema-card dark:shadow-none">
                <div className="flex items-center justify-between">
                  <span className="font-label text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {t.trueMonthlyCost}
                  </span>
                  <span className="w-7 h-7 rounded-full bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark inline-flex items-center justify-center">
                    <AppIcon name="account_balance_wallet" size={15} />
                  </span>
                </div>
                <p className="font-display font-num text-headline-md text-light-on-surface dark:text-dark-on-surface mt-1 tabular-nums">
                  {formatMoney(485, 'SAR', lang)}
                </p>
                <div className="w-full h-2 rounded-full bg-light-surface-container-low dark:bg-dark-card-low mt-2.5 overflow-hidden flex gap-0.5">
                  <div className="w-3/4 h-full bg-mint dark:bg-mint-dark rounded-s-full" />
                  <div className="w-1/4 h-full bg-teal dark:bg-teal-dark rounded-e-full" />
                </div>
              </div>
              <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-3.5 shadow-rema-card dark:shadow-none">
                <span className="w-8 h-8 rounded-full bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark inline-flex items-center justify-center">
                  <AppIcon name="sports_esports" size={17} />
                </span>
                <p className="font-headline text-body-md text-light-on-surface dark:text-dark-on-surface mt-2">
                  {t.catGaming}
                </p>
                <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  PS+, Xbox
                </p>
              </div>
              <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border p-3.5 shadow-rema-card dark:shadow-none">
                <span className="w-8 h-8 rounded-full bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark inline-flex items-center justify-center">
                  <AppIcon name="credit_score" size={17} />
                </span>
                <p className="font-headline text-body-md text-light-on-surface dark:text-dark-on-surface mt-2">
                  {t.catPayments}
                </p>
                <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Tabby, Tamara
                </p>
              </div>
            </div>

            <div className="flex flex-col items-center text-center gap-2.5 max-w-xs">
              <span className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-card-low font-label text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.onbSlide2Badge}
              </span>
              <h1 className="font-headline text-headline-lg-mobile">{t.onbSlide2Title}</h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                {t.onbSlide2Desc}
              </p>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <div className="w-full max-w-[300px] mx-auto flex flex-col gap-3">
              <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none p-3.5 flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-black/10 dark:border-dark-border">
                  <img src="/icon-192.png" alt="" className="w-full h-full object-cover" />
                </div>
                <div className="min-w-0 flex-1 text-start">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-[13px]">{t.onbNotifSampleTitle}</span>
                    <span className="font-num text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      10:00
                    </span>
                  </div>
                  <p className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5 leading-relaxed">
                    {t.onbNotifSampleBody}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGrantNotifications}
                disabled={notifStatus === 'granted'}
                className={`w-full rounded-xl py-3 px-4 font-label text-label-md inline-flex items-center justify-center gap-2 transition-all active:scale-95 border ${
                  notifStatus === 'granted'
                    ? 'bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark border-mint/25 dark:border-mint-dark/25'
                    : 'bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark border-blue/20 dark:border-blue-dark/25 shadow-sm dark:shadow-none'
                }`}
              >
                <AppIcon
                  name={notifStatus === 'granted' ? 'check_circle' : 'notifications_active'}
                  size={18}
                />
                <span>
                  {notifStatus === 'granted' ? t.onbEnabledNotif : t.onbEnableNotif}
                </span>
              </button>
            </div>

            <div className="flex flex-col items-center text-center gap-2.5 max-w-xs">
              <span className="px-3 py-1 rounded-full bg-light-surface-container dark:bg-dark-card-low font-label text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.onbSlide3Badge}
              </span>
              <h1 className="font-headline text-headline-lg-mobile">{t.onbSlide3Title}</h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
                {t.onbSlide3Desc}
              </p>
            </div>
          </>
        )}
      </main>

      {/* Footer: Smooth Dot Indicators + CTA */}
      <footer className="flex flex-col gap-4">
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: SLIDE_COUNT }).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                hapticLight();
                setStep(idx);
              }}
              aria-label={`${idx + 1}`}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === step
                  ? 'w-7 bg-light-primary dark:bg-dark-on-surface'
                  : 'w-2 bg-light-outline-variant dark:bg-dark-card-high'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          {step > 0 && (
            <button
              type="button"
              onClick={goPrev}
              aria-label="Back"
              className="w-14 h-14 rounded-full bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface shrink-0 active:scale-95 transition-transform"
            >
              <AppIcon name={isRtl ? 'arrow_forward' : 'arrow_back'} size={20} />
            </button>
          )}
          <button
            type="button"
            onClick={goNext}
            className="flex-1 h-14 rounded-full bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface font-label text-label-lg shadow-md dark:shadow-none inline-flex items-center justify-center gap-2 transition-transform active:scale-95 hover:bg-light-primary-container dark:hover:bg-white"
          >
            <span>{step === SLIDE_COUNT - 1 ? t.onbStart : t.onbNext}</span>
            {step < SLIDE_COUNT - 1 && (
              <AppIcon name={isRtl ? 'arrow_back' : 'arrow_forward'} size={18} />
            )}
          </button>
        </div>
      </footer>
    </div>
  );
};

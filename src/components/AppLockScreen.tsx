import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { Language } from '../types';
import {
  authenticateBiometric,
  checkBiometricAvailability,
  hashPin,
  verifyPin,
} from '../utils/appLock';
import { hapticLight, hapticMedium, hapticSuccess } from '../utils/haptics';
import { getTranslations } from '../utils/i18n';
import { AppIcon } from './AppIcon';

export type AppLockScreenMode = 'unlock' | 'setup' | 'change' | 'disable';

interface AppLockScreenProps {
  mode: AppLockScreenMode;
  lang: Language;
  expectedPinHash?: string;
  biometricEnabled?: boolean;
  onUnlocked?: () => void;
  onPinSaved?: (pinHash: string) => void;
  onDisabled?: () => void;
  onCancel?: () => void;
}

type FlowStep = 'verify' | 'create' | 'confirm';

const PIN_LENGTH = 4;

export const AppLockScreen: React.FC<AppLockScreenProps> = ({
  mode,
  lang,
  expectedPinHash,
  biometricEnabled = false,
  onUnlocked,
  onPinSaved,
  onDisabled,
  onCancel,
}) => {
  const t = getTranslations(lang);
  const initialStep: FlowStep = mode === 'setup' ? 'create' : 'verify';

  const [step, setStep] = useState<FlowStep>(initialStep);
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shaking, setShaking] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const autoPromptFiredRef = useRef(false);

  const canUseBiometric =
    biometricAvailable &&
    biometricEnabled &&
    step === 'verify' &&
    (mode === 'unlock' || mode === 'disable');

  const triggerError = useCallback((msg: string) => {
    hapticMedium();
    setErrorMsg(msg);
    setShaking(true);
    window.setTimeout(() => {
      setShaking(false);
      setPin('');
    }, 340);
  }, []);

  const handleBiometricTrigger = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await authenticateBiometric({
        title: t.biometricPromptTitle,
        subtitle: t.biometricPromptSubtitle,
        negativeButtonText: t.biometricUsePinBtn,
      });
      if (res.authenticated) {
        hapticSuccess();
        if (mode === 'unlock') onUnlocked?.();
        else if (mode === 'disable') onDisabled?.();
      }
    } finally {
      setBusy(false);
    }
  }, [busy, mode, onDisabled, onUnlocked, t]);

  useEffect(() => {
    let mounted = true;
    checkBiometricAvailability().then((res) => {
      if (!mounted) return;
      setBiometricAvailable(res.available);
      if (
        res.available &&
        biometricEnabled &&
        !autoPromptFiredRef.current &&
        (mode === 'unlock' || mode === 'disable')
      ) {
        autoPromptFiredRef.current = true;
        window.setTimeout(() => {
          if (mounted) {
            handleBiometricTrigger();
          }
        }, 180);
      }
    });
    return () => {
      mounted = false;
    };
  }, [biometricEnabled, mode, handleBiometricTrigger]);

  const handleCompletePin = useCallback(
    async (entered: string) => {
      if (busy) return;
      setBusy(true);
      try {
        if (step === 'verify') {
          const ok = await verifyPin(entered, expectedPinHash);
          if (!ok) {
            triggerError(t.pinWrongError);
            return;
          }
          hapticSuccess();
          setErrorMsg(null);
          if (mode === 'unlock') {
            onUnlocked?.();
          } else if (mode === 'disable') {
            onDisabled?.();
          } else if (mode === 'change') {
            setPin('');
            setStep('create');
          }
          return;
        }

        if (step === 'create') {
          hapticLight();
          setFirstPin(entered);
          setPin('');
          setErrorMsg(null);
          setStep('confirm');
          return;
        }

        if (step === 'confirm') {
          if (entered !== firstPin) {
            triggerError(t.pinMismatchError);
            setFirstPin('');
            setStep('create');
            return;
          }
          const hashed = await hashPin(entered);
          hapticSuccess();
          setErrorMsg(null);
          onPinSaved?.(hashed);
        }
      } finally {
        setBusy(false);
      }
    },
    [
      busy,
      expectedPinHash,
      firstPin,
      mode,
      onDisabled,
      onPinSaved,
      onUnlocked,
      step,
      t.pinMismatchError,
      t.pinWrongError,
      triggerError,
    ]
  );

  const appendDigit = useCallback(
    (digit: string) => {
      if (busy || shaking) return;
      hapticLight();
      setErrorMsg(null);
      setPin((prev) => {
        if (prev.length >= PIN_LENGTH) return prev;
        const next = prev + digit;
        if (next.length === PIN_LENGTH) {
          window.setTimeout(() => {
            handleCompletePin(next);
          }, 90);
        }
        return next;
      });
    },
    [busy, shaking, handleCompletePin]
  );

  const handleBackspace = useCallback(() => {
    if (busy || shaking) return;
    hapticLight();
    setPin((prev) => prev.slice(0, -1));
  }, [busy, shaking]);

  // Support hardware keyboard entry on desktop / tablets
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape' && mode !== 'unlock' && onCancel) {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendDigit, handleBackspace, mode, onCancel]);

  const title =
    step === 'create'
      ? t.pinSetupTitle
      : step === 'confirm'
      ? t.pinConfirmTitle
      : mode === 'unlock'
      ? t.pinUnlockTitle
      : t.pinCurrentTitle;

  const subtitle =
    step === 'create'
      ? t.pinSetupSubtitle
      : step === 'confirm'
      ? t.pinConfirmSubtitle
      : mode === 'unlock'
      ? t.pinUnlockSubtitle
      : t.pinCurrentSubtitle;

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-lock-title"
      className="fixed inset-0 z-[100] bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col justify-between px-6 pt-safe-top pb-10 select-none"
    >
      {/* Top Bar */}
      <div className="w-full max-w-sm mx-auto flex items-center justify-between min-h-[40px]">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl accent-pill inline-flex items-center justify-center">
            <AppIcon name="lock" size={16} />
          </span>
          <span className="font-headline text-[15px] font-bold">Rebill</span>
        </div>
        {mode !== 'unlock' && onCancel && (
          <button
            type="button"
            onClick={() => {
              hapticLight();
              onCancel();
            }}
            aria-label={t.cancel}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border text-light-on-surface dark:text-dark-on-surface"
          >
            <AppIcon name="close" size={17} />
          </button>
        )}
      </div>

      {/* Center Lock Identity & 4-Dot PIN Indicator */}
      <div className="w-full max-w-sm mx-auto flex flex-col items-center text-center gap-5 my-auto py-4">
        <div className="w-16 h-16 rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none inline-flex items-center justify-center">
          <AppIcon
            name={step === 'create' || step === 'confirm' ? 'key_round' : 'lock'}
            size={28}
            className="text-mint-light dark:text-mint-dark"
          />
        </div>

        <div className="flex flex-col gap-1">
          <h1
            id="app-lock-title"
            className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
          >
            {title}
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-[260px]">
            {subtitle}
          </p>
        </div>

        {/* 4 PIN Dots */}
        <div
          dir="ltr"
          aria-label={`${pin.length} / ${PIN_LENGTH}`}
          className={`flex items-center justify-center gap-4 py-2 ${
            shaking ? 'animate-pin-shake' : ''
          }`}
        >
          {Array.from({ length: PIN_LENGTH }).map((_, idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                className={`w-4 h-4 rounded-full transition-all duration-150 ${
                  shaking
                    ? 'bg-coral dark:bg-coral-dark scale-110'
                    : filled
                    ? 'bg-light-primary dark:bg-mint-dark scale-110'
                    : 'bg-light-surface-container-high dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border'
                }`}
              />
            );
          })}
        </div>

        <div
          role="alert"
          aria-live="polite"
          className="min-h-[20px] font-label text-[12px] font-semibold text-coral-light dark:text-coral-dark"
        >
          {errorMsg || ''}
        </div>
      </div>

      {/* Minimal Bento Numeric Keypad (Always LTR 1-2-3 layout with Western tabular numerals) */}
      <div className="w-full max-w-[296px] mx-auto flex flex-col gap-4">
        <div dir="ltr" className="grid grid-cols-3 gap-3.5 justify-items-center">
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendDigit(d)}
              className="w-[74px] h-[64px] rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none font-display font-num text-[24px] font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums inline-flex items-center justify-center active:scale-92 active:bg-light-surface-container-low dark:active:bg-dark-card-low transition-transform"
            >
              {d}
            </button>
          ))}

          {/* Bottom-left: Biometric trigger (if enabled & available) */}
          {canUseBiometric ? (
            <button
              type="button"
              onClick={handleBiometricTrigger}
              aria-label={t.useBiometricBtn}
              className="w-[74px] h-[64px] rounded-2xl bg-mint-tint-light dark:bg-mint-tint-dark border border-mint/25 dark:border-mint-dark/25 text-mint-light dark:text-mint-dark inline-flex items-center justify-center active:scale-92 transition-transform"
            >
              <AppIcon name="fingerprint" size={26} />
            </button>
          ) : (
            <div className="w-[74px] h-[64px]" aria-hidden="true" />
          )}

          {/* Bottom-center: 0 */}
          <button
            type="button"
            onClick={() => appendDigit('0')}
            className="w-[74px] h-[64px] rounded-2xl bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant dark:border-dark-border shadow-rema-card dark:shadow-none font-display font-num text-[24px] font-bold text-light-on-surface dark:text-dark-on-surface tabular-nums inline-flex items-center justify-center active:scale-92 active:bg-light-surface-container-low dark:active:bg-dark-card-low transition-transform"
          >
            0
          </button>

          {/* Bottom-right: Backspace */}
          <button
            type="button"
            onClick={handleBackspace}
            disabled={pin.length === 0}
            aria-label="Backspace"
            className="w-[74px] h-[64px] rounded-2xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center active:scale-92 transition-transform disabled:opacity-35"
          >
            <AppIcon name="backspace" size={22} />
          </button>
        </div>

        {canUseBiometric && (
          <button
            type="button"
            onClick={handleBiometricTrigger}
            className="mx-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-label text-[12px] font-semibold text-mint-light dark:text-mint-dark hover:opacity-85 transition-opacity"
          >
            <AppIcon name="fingerprint" size={16} />
            <span>{t.useBiometricBtn}</span>
          </button>
        )}
      </div>
    </div>
  );
};

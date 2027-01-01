import React, { useEffect, useState } from 'react';
import type { AppLockDelay, AppLockSettings, Language } from '../types';
import {
  authenticateBiometric,
  checkBiometricAvailability,
  migrateAppLockSettings,
} from '../utils/appLock';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import { getTranslations, isRtlLanguage } from '../utils/i18n';
import { AppIcon } from './AppIcon';
import { AppLockScreen, type AppLockScreenMode } from './AppLockScreen';

interface AppLockSettingsCardProps {
  appLock?: AppLockSettings;
  lang: Language;
  onUpdateAppLock: (updates: Partial<AppLockSettings>) => void;
  onToast: (type: 'ok' | 'err', msg: string) => void;
}

export const AppLockSettingsCard: React.FC<AppLockSettingsCardProps> = ({
  appLock: rawAppLock,
  lang,
  onUpdateAppLock,
  onToast,
}) => {
  const t = getTranslations(lang);
  const isRtl = isRtlLanguage(lang);
  const lock = migrateAppLockSettings(rawAppLock);

  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<AppLockScreenMode | null>(null);

  useEffect(() => {
    let mounted = true;
    checkBiometricAvailability().then((res) => {
      if (mounted) setBiometricAvailable(res.available);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleToggleLock = () => {
    hapticLight();
    if (lock.enabled) {
      setPinModalMode('disable');
    } else {
      setPinModalMode('setup');
    }
  };

  const handleToggleBiometric = async () => {
    hapticLight();
    if (!biometricAvailable) {
      onToast('err', t.biometricUnavailableHint);
      return;
    }
    if (lock.biometricEnabled) {
      onUpdateAppLock({ biometricEnabled: false });
      return;
    }
    const res = await authenticateBiometric({
      title: t.biometricPromptTitle,
      subtitle: t.biometricPromptSubtitle,
      negativeButtonText: t.cancel,
    });
    if (res.authenticated) {
      onUpdateAppLock({ biometricEnabled: true });
      hapticSuccess();
    }
  };

  const delayOptions: { value: AppLockDelay; label: string }[] = [
    { value: 0, label: t.lockDelayImmediate },
    { value: 60, label: t.lockDelay1Min },
    { value: 300, label: t.lockDelay5Min },
  ];

  return (
    <>
      <div className="flex flex-col gap-4">
        {/* Enable App Lock Switch */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t.enableAppLockLabel}
            </p>
            <p className="font-body text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.enableAppLockDesc}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={lock.enabled}
            aria-label={t.enableAppLockLabel}
            onClick={handleToggleLock}
            dir="ltr"
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none ${
              lock.enabled
                ? 'bg-light-primary dark:bg-mint-dark'
                : 'bg-light-outline-variant dark:bg-dark-card-high'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-dark-surface shadow-sm dark:shadow-none transition-transform duration-200 ${
                lock.enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {lock.enabled && (
          <>
            <hr className="border-light-outline-variant/60 dark:border-dark-outline-variant" />

            {/* Native Biometrics Toggle */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark inline-flex items-center justify-center shrink-0">
                  <AppIcon name="fingerprint" size={17} />
                </span>
                <div className="min-w-0">
                  <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {t.biometricUnlockLabel}
                  </p>
                  <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {biometricAvailable ? t.biometricUnlockDesc : t.biometricUnavailableHint}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={lock.biometricEnabled}
                aria-label={t.biometricUnlockLabel}
                disabled={!biometricAvailable && !lock.biometricEnabled}
                onClick={handleToggleBiometric}
                dir="ltr"
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none disabled:opacity-40 ${
                  lock.biometricEnabled
                    ? 'bg-light-primary dark:bg-mint-dark'
                    : 'bg-light-outline-variant dark:bg-dark-card-high'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-dark-surface shadow-sm dark:shadow-none transition-transform duration-200 ${
                    lock.biometricEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            <hr className="border-light-outline-variant/60 dark:border-dark-outline-variant" />

            {/* Auto-Lock Delay Segmented Pill */}
            <div className="flex flex-col gap-2">
              <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                {t.lockDelayLabel}
              </span>
              <div
                role="radiogroup"
                aria-label={t.lockDelayLabel}
                className="grid grid-cols-3 p-1 rounded-full bg-light-surface-container dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border"
              >
                {delayOptions.map((opt) => {
                  const active = lock.delaySeconds === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        hapticLight();
                        onUpdateAppLock({ delaySeconds: opt.value });
                      }}
                      className={`py-1.5 px-2 rounded-full font-label text-label-sm transition-all truncate ${
                        active
                          ? 'bg-light-surface-container-lowest dark:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface shadow-sm dark:shadow-none'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <hr className="border-light-outline-variant/60 dark:border-dark-outline-variant" />

            {/* Change 4-Digit PIN */}
            <button
              type="button"
              onClick={() => {
                hapticLight();
                setPinModalMode('change');
              }}
              className="flex items-center justify-between gap-3 py-1 text-start hover:opacity-85 transition-opacity"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-light-surface-container-low dark:bg-dark-card-low text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center shrink-0">
                  <AppIcon name="key_round" size={16} />
                </span>
                <span className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                  {t.changePinBtn}
                </span>
              </div>
              <AppIcon
                name={isRtl ? 'chevron_left' : 'chevron_right'}
                size={17}
                className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
              />
            </button>
          </>
        )}
      </div>

      {pinModalMode && (
        <AppLockScreen
          mode={pinModalMode}
          lang={lang}
          expectedPinHash={lock.pinHash}
          biometricEnabled={lock.biometricEnabled}
          onPinSaved={(pinHash) => {
            const wasSetup = pinModalMode === 'setup';
            onUpdateAppLock({
              enabled: true,
              pinHash,
              biometricEnabled: wasSetup ? biometricAvailable : lock.biometricEnabled,
            });
            setPinModalMode(null);
            onToast('ok', wasSetup ? t.pinSetSuccessToast : t.pinChangedSuccessToast);
          }}
          onDisabled={() => {
            onUpdateAppLock({
              enabled: false,
              biometricEnabled: false,
              pinHash: undefined,
            });
            setPinModalMode(null);
            onToast('ok', t.pinDisabledToast);
          }}
          onCancel={() => setPinModalMode(null)}
        />
      )}
    </>
  );
};

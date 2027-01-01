import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import type {
  AppSettings,
  ExternalNotificationChannelType,
  InternalSoundEvent,
  SoundId,
  SoundSettings,
} from '../types';
import {
  audioManager,
  getSoundDisplayName,
  INTERNAL_EVENT_BASE_VOLUMES,
  migrateSoundSettings,
  SOUND_CATALOG,
} from '../utils/audioManager';
import { hapticLight, hapticSuccess } from '../utils/haptics';
import { getTranslations, isRtlLanguage } from '../utils/i18n';
import {
  openSystemChannelSettings,
  sendTestNotification,
} from '../utils/notifications';
import { AppIcon } from './AppIcon';

interface SoundsNotificationsCardProps {
  settings: AppSettings;
  onUpdateSettings: (updates: Partial<AppSettings>) => void;
  onUpdateSoundSettings: (updates: Partial<SoundSettings>) => void;
  onUpdateExternalSound: (
    channelType: ExternalNotificationChannelType,
    soundId: SoundId
  ) => Promise<void>;
  onRestoreDefaultSounds: () => Promise<void>;
  onToast: (type: 'ok' | 'err', msg: string) => void;
}

type PickerTarget =
  | { kind: 'internal'; key: InternalSoundEvent }
  | { kind: 'external'; key: ExternalNotificationChannelType }
  | null;

export const SoundsNotificationsCard: React.FC<SoundsNotificationsCardProps> = ({
  settings,
  onUpdateSettings,
  onUpdateSoundSettings,
  onUpdateExternalSound,
  onRestoreDefaultSounds,
  onToast,
}) => {
  const t = getTranslations(settings.language);
  const isRtl = isRtlLanguage(settings.language);
  const isNative = Capacitor.isNativePlatform();
  const sounds = migrateSoundSettings(settings.sounds);

  const [openPicker, setOpenPicker] = useState<PickerTarget>(null);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const isTargetOpen = (kind: 'internal' | 'external', key: string) =>
    openPicker?.kind === kind && openPicker?.key === key;

  const togglePicker = (kind: 'internal' | 'external', key: string) => {
    hapticLight();
    if (isTargetOpen(kind, key)) {
      setOpenPicker(null);
    } else {
      setOpenPicker({ kind, key } as PickerTarget);
    }
  };

  const handlePreview = (soundId: SoundId, baseVol = 0.85) => {
    if (soundId === 'none') return;
    hapticLight();
    setPreviewingId(soundId);
    audioManager.previewSound(soundId, baseVol);
    window.setTimeout(() => {
      setPreviewingId((cur) => (cur === soundId ? null : cur));
    }, 550);
  };

  const internalEvents: {
    key: InternalSoundEvent;
    label: string;
    icon: string;
    baseVol: number;
  }[] = [
    {
      key: 'itemAdded',
      label: t.soundEventAdded,
      icon: 'add_circle',
      baseVol: INTERNAL_EVENT_BASE_VOLUMES.itemAdded,
    },
    {
      key: 'itemSettled',
      label: t.soundEventSettled,
      icon: 'check_circle',
      baseVol: INTERNAL_EVENT_BASE_VOLUMES.itemSettled,
    },
    {
      key: 'monthCompleted',
      label: t.soundEventMonthCompleted,
      icon: 'verified',
      baseVol: INTERNAL_EVENT_BASE_VOLUMES.monthCompleted,
    },
  ];

  const externalChannels: {
    key: ExternalNotificationChannelType;
    label: string;
    desc: string;
    icon: string;
    tintClass: string;
  }[] = [
    {
      key: 'general',
      label: t.channelGeneralTitle,
      desc: t.channelGeneralDesc,
      icon: 'summarize',
      tintClass: 'bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark',
    },
    {
      key: 'upcoming',
      label: t.channelUpcomingTitle,
      desc: t.channelUpcomingDesc,
      icon: 'notifications_active',
      tintClass: 'bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark',
    },
    {
      key: 'due',
      label: t.channelDueTitle,
      desc: t.channelDueDesc,
      icon: 'event_available',
      tintClass: 'bg-coral-tint-light text-coral-light dark:bg-coral-tint-dark dark:text-coral-dark',
    },
  ];

  const renderSoundOptionsList = (
    selectedId: SoundId,
    baseVol: number,
    onSelect: (id: SoundId) => void
  ) => (
    <div className="animate-popover-enter mt-2 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant/60 dark:border-dark-border p-1.5 flex flex-col gap-1">
      {/* Silent / None Option */}
      <button
        type="button"
        onClick={() => {
          hapticLight();
          onSelect('none');
          setOpenPicker(null);
        }}
        className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-start transition-colors ${
          selectedId === 'none'
            ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
            : 'hover:bg-light-surface-container dark:hover:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <AppIcon name="volume_off" size={15} />
          <span className="font-label text-[12px] font-semibold truncate">
            {t.soundSilentOption}
          </span>
        </div>
        {selectedId === 'none' && <AppIcon name="check" size={15} />}
      </button>

      {/* All 10 Exclusive Offline .ogg Sounds */}
      {SOUND_CATALOG.map((sound, idx) => {
        const active = selectedId === sound.id;
        const isPlaying = previewingId === sound.id;
        return (
          <div
            key={sound.id}
            className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg transition-colors ${
              active
                ? 'bg-light-primary text-light-on-primary dark:bg-dark-on-surface dark:text-dark-surface'
                : 'hover:bg-light-surface-container dark:hover:bg-dark-card-high text-light-on-surface dark:text-dark-on-surface'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                hapticLight();
                onSelect(sound.id);
                setOpenPicker(null);
              }}
              className="flex-1 flex items-center gap-2 text-start min-w-0 py-0.5"
            >
              <span
                className={`font-num text-[10px] w-4 text-center shrink-0 ${
                  active ? 'opacity-80' : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {String(idx + 1).padStart(2, '0')}
              </span>
              <span className="font-label text-[12px] font-semibold truncate">
                {t.soundNames[sound.id]}
              </span>
              <span
                dir="ltr"
                className={`font-num text-[10px] truncate ${
                  active ? 'opacity-70' : 'text-light-on-surface-variant/75 dark:text-dark-on-surface-variant/75'
                }`}
              >
                {sound.fileName}
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {active && <AppIcon name="check" size={14} />}
              <button
                type="button"
                aria-label={`${t.previewSoundBtn} ${t.soundNames[sound.id]}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handlePreview(sound.id, baseVol);
                }}
                className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition-transform active:scale-90 ${
                  active
                    ? 'bg-white/20 dark:bg-black/15 text-current'
                    : 'bg-light-surface-container-lowest dark:bg-dark-card border border-light-outline-variant/60 dark:border-dark-border text-light-on-surface dark:text-dark-on-surface'
                }`}
              >
                <AppIcon name={isPlaying ? 'graphic_eq' : 'play_arrow'} size={14} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Daily Reminder Time */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-blue-tint-light text-blue-light dark:bg-blue-tint-dark dark:text-blue-dark inline-flex items-center justify-center shrink-0">
            <AppIcon name="schedule" size={18} />
          </span>
          <div className="min-w-0">
            <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t.notificationTimeLabel}
            </p>
            <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {t.notificationTimeDesc}
            </p>
          </div>
        </div>
        <input
          type="time"
          dir="ltr"
          value={settings.notificationTime || '10:00'}
          onChange={(e) => {
            hapticLight();
            onUpdateSettings({ notificationTime: e.target.value || '10:00' });
          }}
          aria-label={t.notificationTimeLabel}
          className="rounded-xl bg-light-surface-container-low dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border font-num text-body-md text-light-on-surface dark:text-dark-on-surface px-2.5 py-1.5 shrink-0"
        />
      </div>

      <hr className="border-light-outline-variant/50 dark:border-dark-border" />

      {/* Internal App Sounds Toggle + Volume Slider */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl accent-pill inline-flex items-center justify-center shrink-0">
              <AppIcon name={sounds.internalEnabled ? 'volume_up' : 'volume_off'} size={18} />
            </span>
            <div className="min-w-0">
              <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
                {t.internalSoundsTitle}
              </p>
              <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {t.internalSoundsDesc}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={sounds.internalEnabled}
            aria-label={t.internalSoundsTitle}
            onClick={() => {
              hapticLight();
              onUpdateSoundSettings({ internalEnabled: !sounds.internalEnabled });
            }}
            dir="ltr"
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 ${
              sounds.internalEnabled
                ? 'bg-light-primary dark:bg-dark-on-surface'
                : 'bg-light-outline-variant dark:bg-dark-card-high'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white dark:bg-dark-surface shadow-sm dark:shadow-none transition-transform duration-200 ${
                sounds.internalEnabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Relative Volume Slider */}
        <div
          className={`rounded-xl bg-light-surface-container-low dark:bg-dark-card-low p-3 border border-light-outline-variant/50 dark:border-dark-border flex flex-col gap-2 transition-opacity ${
            sounds.internalEnabled ? 'opacity-100' : 'opacity-55'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[12px] font-semibold text-light-on-surface dark:text-dark-on-surface">
              {t.soundVolumeLabel}
            </span>
            <span className="font-num text-[12px] font-bold tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {sounds.internalVolume}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            dir="ltr"
            value={sounds.internalVolume}
            disabled={!sounds.internalEnabled}
            onChange={(e) => {
              onUpdateSoundSettings({ internalVolume: Number(e.target.value) });
            }}
            aria-label={t.soundVolumeLabel}
            className="w-full accent-light-primary dark:accent-dark-on-surface cursor-pointer"
          />
          <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t.soundVolumeHint}
          </p>
        </div>

        {/* Per-Event Internal Sound Pickers */}
        <div className="flex flex-col gap-2">
          {internalEvents.map((ev) => {
            const currentId = sounds.internalSounds[ev.key];
            const expanded = isTargetOpen('internal', ev.key);
            const effPct = Math.round(ev.baseVol * sounds.internalVolume);
            return (
              <div
                key={ev.key}
                className="rounded-xl border border-light-outline-variant/60 dark:border-dark-border p-2.5 bg-light-surface-container-lowest dark:bg-dark-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => togglePicker('internal', ev.key)}
                    className="flex-1 flex items-center gap-2.5 text-start min-w-0"
                  >
                    <span className="w-8 h-8 rounded-lg bg-light-surface-container-low dark:bg-dark-card-low inline-flex items-center justify-center shrink-0 text-light-on-surface dark:text-dark-on-surface">
                      <AppIcon name={ev.icon} size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-label text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                        {ev.label}
                      </p>
                      <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {getSoundDisplayName(currentId, t.soundNames, t.soundSilentOption)}
                        {currentId !== 'none' ? ` · ${effPct}%` : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {currentId !== 'none' && (
                      <button
                        type="button"
                        onClick={() => handlePreview(currentId, ev.baseVol)}
                        aria-label={t.previewSoundBtn}
                        className="w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-card-low hover:bg-light-surface-container dark:hover:bg-dark-card-high inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface"
                      >
                        <AppIcon
                          name={previewingId === currentId ? 'graphic_eq' : 'play_arrow'}
                          size={15}
                        />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => togglePicker('internal', ev.key)}
                      aria-expanded={expanded}
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      <AppIcon
                        name="expand_more"
                        size={17}
                        className={`transition-transform ${expanded ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                {expanded &&
                  renderSoundOptionsList(currentId, ev.baseVol, (picked) => {
                    onUpdateSoundSettings({
                      internalSounds: {
                        ...sounds.internalSounds,
                        [ev.key]: picked,
                      },
                    });
                  })}
              </div>
            );
          })}
        </div>
      </div>

      <hr className="border-light-outline-variant/50 dark:border-dark-border" />

      {/* External Notification Sound Channels */}
      <div className="flex flex-col gap-2.5">
        <div>
          <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface">
            {t.externalSoundsTitle}
          </p>
          <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {t.externalSoundsDesc}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          {externalChannels.map((ch) => {
            const currentId = sounds.externalSounds[ch.key];
            const expanded = isTargetOpen('external', ch.key);
            return (
              <div
                key={ch.key}
                className="rounded-xl border border-light-outline-variant/60 dark:border-dark-border p-2.5 bg-light-surface-container-lowest dark:bg-dark-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => togglePicker('external', ch.key)}
                    className="flex-1 flex items-center gap-2.5 text-start min-w-0"
                  >
                    <span
                      className={`w-8 h-8 rounded-lg inline-flex items-center justify-center shrink-0 ${ch.tintClass}`}
                    >
                      <AppIcon name={ch.icon} size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-label text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                        {ch.label}
                      </p>
                      <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                        {getSoundDisplayName(currentId, t.soundNames, t.soundSilentOption)}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {currentId !== 'none' && (
                      <button
                        type="button"
                        onClick={() => handlePreview(currentId, 0.9)}
                        aria-label={t.previewSoundBtn}
                        className="w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-card-low hover:bg-light-surface-container dark:hover:bg-dark-card-high inline-flex items-center justify-center text-light-on-surface dark:text-dark-on-surface"
                      >
                        <AppIcon
                          name={previewingId === currentId ? 'graphic_eq' : 'play_arrow'}
                          size={15}
                        />
                      </button>
                    )}
                    {isNative && (
                      <button
                        type="button"
                        onClick={() => {
                          hapticLight();
                          openSystemChannelSettings(ch.key, settings).catch(() => {});
                        }}
                        title={t.openSystemChannelBtn}
                        aria-label={t.openSystemChannelBtn}
                        className="w-8 h-8 rounded-full bg-light-surface-container-low dark:bg-dark-card-low inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        <AppIcon name="tune" size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => togglePicker('external', ch.key)}
                      aria-expanded={expanded}
                      className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      <AppIcon
                        name="expand_more"
                        size={17}
                        className={`transition-transform ${expanded ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>
                </div>

                {expanded && (
                  <>
                    <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1.5 px-1">
                      {ch.desc}
                    </p>
                    {renderSoundOptionsList(currentId, 0.9, async (picked) => {
                      await onUpdateExternalSound(ch.key, picked);
                      onToast('ok', t.channelUpdatedToast);
                    })}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <hr className="border-light-outline-variant/50 dark:border-dark-border" />

      {/* Test Notification + Restore Default Sounds Actions */}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={async () => {
            hapticLight();
            const ok = await sendTestNotification(settings.language, settings, 'general');
            if (ok) {
              hapticSuccess();
              onToast('ok', t.testNotifSent);
            } else {
              onToast('err', t.testNotifDenied);
            }
          }}
          className="flex items-center justify-between p-2.5 gap-3 hover:bg-light-surface-container-low/70 dark:hover:bg-dark-card-low/70 rounded-xl transition-colors text-start"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-mint-tint-light text-mint-light dark:bg-mint-tint-dark dark:text-mint-dark inline-flex items-center justify-center shrink-0">
              <AppIcon name="notifications_active" size={17} />
            </span>
            <div className="min-w-0">
              <p className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                {t.testNotificationBtn}
              </p>
              <p className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {t.testNotificationDesc}
              </p>
            </div>
          </div>
          <AppIcon
            name={isRtl ? 'chevron_left' : 'chevron_right'}
            size={18}
            className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
          />
        </button>

        <button
          type="button"
          disabled={restoring}
          onClick={async () => {
            hapticLight();
            setRestoring(true);
            try {
              await onRestoreDefaultSounds();
              setOpenPicker(null);
              hapticSuccess();
              onToast('ok', t.soundsRestoredToast);
            } finally {
              setRestoring(false);
            }
          }}
          className="w-full py-2.5 px-4 rounded-xl bg-light-surface-container-low dark:bg-dark-card-low hover:bg-light-surface-container dark:hover:bg-dark-card-high border border-light-outline-variant/70 dark:border-dark-border font-label text-label-md text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99]"
        >
          <AppIcon name="restart_alt" size={16} />
          <span>{t.restoreDefaultSoundsBtn}</span>
        </button>
      </div>
    </div>
  );
};

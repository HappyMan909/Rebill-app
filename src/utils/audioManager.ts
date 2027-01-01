import { Capacitor, registerPlugin } from '@capacitor/core';
import type {
  ExternalNotificationChannelType,
  InternalSoundEvent,
  PaidRecords,
  SoundId,
  SoundSettings,
  SubscriptionItem,
} from '../types';
import { getMonthOccurrences } from './calculations';

export interface SoundCatalogItem {
  id: Exclude<SoundId, 'none'>;
  fileName: string;
  url: string;
  labelEn: string;
  labelAr: string;
}

export const SOUND_CATALOG: readonly SoundCatalogItem[] = [
  {
    id: 'bill_01_balance',
    fileName: 'bill_01_balance.ogg',
    url: '/sounds/bill_01_balance.ogg',
    labelEn: 'Balance',
    labelAr: 'توازن',
  },
  {
    id: 'bill_02_twin',
    fileName: 'bill_02_twin.ogg',
    url: '/sounds/bill_02_twin.ogg',
    labelEn: 'Twin',
    labelAr: 'ثنائي',
  },
  {
    id: 'bill_03_lift',
    fileName: 'bill_03_lift.ogg',
    url: '/sounds/bill_03_lift.ogg',
    labelEn: 'Lift',
    labelAr: 'ارتقاء',
  },
  {
    id: 'bill_04_clarity',
    fileName: 'bill_04_clarity.ogg',
    url: '/sounds/bill_04_clarity.ogg',
    labelEn: 'Clarity',
    labelAr: 'وضوح',
  },
  {
    id: 'bill_05_ease',
    fileName: 'bill_05_ease.ogg',
    url: '/sounds/bill_05_ease.ogg',
    labelEn: 'Ease',
    labelAr: 'راحة',
  },
  {
    id: 'bill_06_settled',
    fileName: 'bill_06_settled.ogg',
    url: '/sounds/bill_06_settled.ogg',
    labelEn: 'Settled',
    labelAr: 'تسديد',
  },
  {
    id: 'bill_07_echo',
    fileName: 'bill_07_echo.ogg',
    url: '/sounds/bill_07_echo.ogg',
    labelEn: 'Echo',
    labelAr: 'صدى',
  },
  {
    id: 'bill_08_veil',
    fileName: 'bill_08_veil.ogg',
    url: '/sounds/bill_08_veil.ogg',
    labelEn: 'Veil',
    labelAr: 'همس',
  },
  {
    id: 'bill_09_due',
    fileName: 'bill_09_due.ogg',
    url: '/sounds/bill_09_due.ogg',
    labelEn: 'Due',
    labelAr: 'استحقاق',
  },
  {
    id: 'bill_10_seal',
    fileName: 'bill_10_seal.ogg',
    url: '/sounds/bill_10_seal.ogg',
    labelEn: 'Seal',
    labelAr: 'ختم',
  },
] as const;

export const VALID_SOUND_IDS = new Set<string>([
  ...SOUND_CATALOG.map((s) => s.id),
  'none',
]);

/** Calibrated default relative volumes (relative to current media/system volume). */
export const INTERNAL_EVENT_BASE_VOLUMES: Record<InternalSoundEvent, number> = {
  itemAdded: 0.7,
  itemSettled: 0.85,
  monthCompleted: 1.0,
};

export function buildChannelId(
  type: ExternalNotificationChannelType,
  soundId: SoundId
): string {
  return `rebill_ch_${type}_${soundId}`;
}

export function createDefaultSoundSettings(): SoundSettings {
  return {
    internalEnabled: true,
    internalVolume: 100,
    internalSounds: {
      itemAdded: 'bill_08_veil',
      itemSettled: 'bill_06_settled',
      monthCompleted: 'bill_05_ease',
    },
    externalSounds: {
      general: 'bill_01_balance',
      upcoming: 'bill_03_lift',
      due: 'bill_09_due',
    },
    channelIds: {
      general: buildChannelId('general', 'bill_01_balance'),
      upcoming: buildChannelId('upcoming', 'bill_03_lift'),
      due: buildChannelId('due', 'bill_09_due'),
    },
  };
}

export function sanitizeSoundId(value: unknown, fallback: SoundId): SoundId {
  return typeof value === 'string' && VALID_SOUND_IDS.has(value)
    ? (value as SoundId)
    : fallback;
}

export function migrateSoundSettings(raw?: Partial<SoundSettings>): SoundSettings {
  const defaults = createDefaultSoundSettings();
  if (!raw || typeof raw !== 'object') return defaults;

  const internalVolume =
    typeof raw.internalVolume === 'number' && Number.isFinite(raw.internalVolume)
      ? Math.max(0, Math.min(100, Math.round(raw.internalVolume)))
      : defaults.internalVolume;

  const generalSound = sanitizeSoundId(
    raw.externalSounds?.general,
    defaults.externalSounds.general
  );
  const upcomingSound = sanitizeSoundId(
    raw.externalSounds?.upcoming,
    defaults.externalSounds.upcoming
  );
  const dueSound = sanitizeSoundId(
    raw.externalSounds?.due,
    defaults.externalSounds.due
  );

  return {
    internalEnabled:
      typeof raw.internalEnabled === 'boolean'
        ? raw.internalEnabled
        : defaults.internalEnabled,
    ...(typeof raw.hapticsEnabled === 'boolean'
      ? { hapticsEnabled: raw.hapticsEnabled }
      : {}),
    internalVolume,
    internalSounds: {
      itemAdded: sanitizeSoundId(
        raw.internalSounds?.itemAdded,
        defaults.internalSounds.itemAdded
      ),
      itemSettled: sanitizeSoundId(
        raw.internalSounds?.itemSettled,
        defaults.internalSounds.itemSettled
      ),
      monthCompleted: sanitizeSoundId(
        raw.internalSounds?.monthCompleted,
        defaults.internalSounds.monthCompleted
      ),
    },
    externalSounds: {
      general: generalSound,
      upcoming: upcomingSound,
      due: dueSound,
    },
    channelIds: {
      general:
        typeof raw.channelIds?.general === 'string' && raw.channelIds.general.length > 0
          ? raw.channelIds.general
          : buildChannelId('general', generalSound),
      upcoming:
        typeof raw.channelIds?.upcoming === 'string' && raw.channelIds.upcoming.length > 0
          ? raw.channelIds.upcoming
          : buildChannelId('upcoming', upcomingSound),
      due:
        typeof raw.channelIds?.due === 'string' && raw.channelIds.due.length > 0
          ? raw.channelIds.due
          : buildChannelId('due', dueSound),
    },
  };
}

export function getSoundCatalogEntry(id: SoundId): SoundCatalogItem | null {
  if (id === 'none') return null;
  return SOUND_CATALOG.find((s) => s.id === id) || null;
}

export function getSoundDisplayName(
  id: SoundId,
  soundNames: Record<Exclude<SoundId, 'none'>, string>,
  silentLabel: string
): string {
  if (id === 'none') return silentLabel;
  return soundNames[id] || silentLabel;
}

/**
 * Pure decision helper determining which internal sound event (if any) should fire
 * after toggling paid status on an item.
 *
 * Strict guarantees:
 * - Never fires when unmarking an item as paid (wasPaid === true).
 * - Never fires monthCompleted if total current-month obligations === 0.
 * - Plays monthCompleted INSTEAD of itemSettled (never both) ONLY when settling
 *   the LAST remaining unpaid obligation of the current calendar month.
 * - Independent of any UI filters (always checks filter = 'all').
 */
export function resolvePaidSoundEvent(params: {
  wasPaid: boolean;
  prevItems: SubscriptionItem[];
  prevPaid: PaidRecords;
  nextItems: SubscriptionItem[];
  nextPaid: PaidRecords;
  targetYear: number;
  targetMonth0: number;
  now?: Date;
}): InternalSoundEvent | null {
  if (params.wasPaid) return null;

  const now = params.now ?? new Date();
  const isCurrentMonth =
    params.targetYear === now.getFullYear() &&
    params.targetMonth0 === now.getMonth();

  if (isCurrentMonth) {
    const occBefore = getMonthOccurrences(
      params.prevItems,
      params.prevPaid,
      params.targetYear,
      params.targetMonth0,
      'all'
    ).filter((o) => !o.isPrepaidExpiry);
    const occAfter = getMonthOccurrences(
      params.nextItems,
      params.nextPaid,
      params.targetYear,
      params.targetMonth0,
      'all'
    ).filter((o) => !o.isPrepaidExpiry);

    const totalActive = occAfter.length;
    const unpaidBefore = occBefore.filter((o) => !o.isPaid).length;
    const unpaidAfter = occAfter.filter((o) => !o.isPaid).length;

    if (totalActive > 0 && unpaidBefore > 0 && unpaidAfter === 0) {
      return 'monthCompleted';
    }
  }

  return 'itemSettled';
}

export interface ChannelDescriptor {
  id: string;
  name: string;
  description: string;
  sound: SoundId;
  importance: number;
}

export interface AudioBridgeNativePlugin {
  setSystemBars(options: {
    isDark: boolean;
    backgroundColor: string;
  }): Promise<{ applied: boolean }>;
  preloadSounds(): Promise<{ loaded: number }>;
  playSound(options: {
    soundId: string;
    volume: number;
    isPreview?: boolean;
  }): Promise<{ played: boolean; reason?: string }>;
  ensureChannels(options: {
    channels: ChannelDescriptor[];
  }): Promise<{ created: number }>;
  switchChannelSound(options: {
    oldChannelId?: string;
    channel: ChannelDescriptor;
  }): Promise<{ switched: boolean }>;
  openChannelSettings(options: { channelId: string }): Promise<{ opened: boolean }>;
  releaseAudio(): Promise<void>;
}

export const AudioBridge = registerPlugin<AudioBridgeNativePlugin>('AudioBridge');

const SOUND_PREFS_STORAGE_KEY = 'rebill_sound_prefs_v1';
const MIN_PLAY_GAP_MS = 140;

class AudioManagerImpl {
  private settings: SoundSettings = createDefaultSoundSettings();
  private audioCtx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingPromises = new Map<string, Promise<AudioBuffer | null>>();
  private activeSource: AudioBufferSourceNode | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;
  private lastPlayTimestamp = 0;
  private preloadedNative = false;

  constructor() {
    this.loadPersistedBackup();
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.release());
    }
  }

  private loadPersistedBackup(): void {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(SOUND_PREFS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SoundSettings>;
      this.settings = migrateSoundSettings(parsed);
    } catch {
      // Ignore parse/storage errors
    }
  }

  public setSettings(next: SoundSettings): void {
    this.settings = migrateSoundSettings(next);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SOUND_PREFS_STORAGE_KEY, JSON.stringify(this.settings));
      }
    } catch {
      // Ignore storage quota errors
    }
  }

  public getSettings(): SoundSettings {
    return this.settings;
  }

  /**
   * Computes final relative volume (0..1) relative to device media/system volume.
   * Never modifies device volume.
   */
  public computeEventVolume(event: InternalSoundEvent): number {
    const base = INTERNAL_EVENT_BASE_VOLUMES[event];
    const scale = Math.max(0, Math.min(100, this.settings.internalVolume)) / 100;
    return Math.max(0, Math.min(1, Number((base * scale).toFixed(4))));
  }

  public preload(): void {
    if (Capacitor.isNativePlatform()) {
      if (!this.preloadedNative) {
        this.preloadedNative = true;
        AudioBridge.preloadSounds().catch(() => {
          this.preloadedNative = false;
        });
      }
      return;
    }

    // Lazily preload the 3 currently configured internal sounds on web
    const unique = new Set<SoundId>([
      this.settings.internalSounds.itemAdded,
      this.settings.internalSounds.itemSettled,
      this.settings.internalSounds.monthCompleted,
    ]);
    for (const id of unique) {
      if (id !== 'none') {
        void this.ensureWebBuffer(id);
      }
    }
  }

  /**
   * Plays an internal UI sound ONLY for the 3 valid post-persistence events.
   * Respects enabled flag, silent option, debounce, Silent Mode & DND.
   */
  public playInternalEvent(event: InternalSoundEvent): boolean {
    if (!this.settings.internalEnabled) return false;
    const soundId = this.settings.internalSounds[event];
    if (!soundId || soundId === 'none') return false;

    const volume = this.computeEventVolume(event);
    if (volume <= 0) return false;

    return this.playRaw(soundId, volume, false);
  }

  /**
   * Instant preview inside Settings UI (audition before selecting).
   * Works even if internal sounds toggle is off, unless soundId is 'none'.
   */
  public previewSound(soundId: SoundId, baseVolume = 0.85): boolean {
    if (!soundId || soundId === 'none') return false;
    const scale = Math.max(0.4, Math.min(1, (this.settings.internalVolume || 100) / 100));
    const volume = Math.max(0.15, Math.min(1, Number((baseVolume * scale).toFixed(4))));
    return this.playRaw(soundId, volume, true);
  }

  private playRaw(
    soundId: Exclude<SoundId, 'none'>,
    volume: number,
    isPreview: boolean
  ): boolean {
    const now = Date.now();
    // Debounce rapid repeated taps to prevent spam/overlap (allow slightly quicker preview taps)
    const minGap = isPreview ? 90 : MIN_PLAY_GAP_MS;
    if (now - this.lastPlayTimestamp < minGap) {
      return false;
    }
    this.lastPlayTimestamp = now;

    if (Capacitor.isNativePlatform()) {
      AudioBridge.playSound({ soundId, volume, isPreview }).catch(() => {});
      return true;
    }

    void this.playWeb(soundId, volume);
    return true;
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.audioCtx) return this.audioCtx;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.audioCtx = new Ctor();
      return this.audioCtx;
    } catch {
      return null;
    }
  }

  private async ensureWebBuffer(
    soundId: Exclude<SoundId, 'none'>
  ): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(soundId);
    if (cached) return cached;

    const existingPromise = this.loadingPromises.get(soundId);
    if (existingPromise) return existingPromise;

    const entry = getSoundCatalogEntry(soundId);
    const ctx = this.getAudioContext();
    if (!entry || !ctx || typeof fetch === 'undefined') return null;

    const promise = fetch(entry.url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((arr) => ctx.decodeAudioData(arr.slice(0)))
      .then((buf) => {
        this.bufferCache.set(soundId, buf);
        this.loadingPromises.delete(soundId);
        return buf;
      })
      .catch(() => {
        this.loadingPromises.delete(soundId);
        return null;
      });

    this.loadingPromises.set(soundId, promise);
    return promise;
  }

  private stopWebPlayback(): void {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.activeSource = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activeHtmlAudio = null;
    }
  }

  private async playWeb(
    soundId: Exclude<SoundId, 'none'>,
    volume: number
  ): Promise<void> {
    this.stopWebPlayback();

    const ctx = this.getAudioContext();
    if (ctx) {
      try {
        if (ctx.state === 'suspended') {
          await ctx.resume();
        }
        const buffer = await this.ensureWebBuffer(soundId);
        if (buffer) {
          this.stopWebPlayback();
          const source = ctx.createBufferSource();
          source.buffer = buffer;

          // Clean loudness boost (up to 2.8x) routed through a DynamicsCompressorNode limiter
          // so naturally soft ambient .ogg tones are crisp and clearly audible without clipping.
          const gain = ctx.createGain();
          gain.gain.value = Math.max(0, Math.min(2.8, volume * 2.8));

          const limiter = ctx.createDynamicsCompressor();
          limiter.threshold.value = -3;
          limiter.knee.value = 6;
          limiter.ratio.value = 12;
          limiter.attack.value = 0.002;
          limiter.release.value = 0.1;

          source.connect(gain);
          gain.connect(limiter);
          limiter.connect(ctx.destination);
          source.onended = () => {
            if (this.activeSource === source) {
              this.activeSource = null;
            }
            try {
              source.disconnect();
              gain.disconnect();
              limiter.disconnect();
            } catch {
              // Ignore
            }
          };
          this.activeSource = source;
          source.start(0);
          return;
        }
      } catch {
        // Fall back to HTMLAudioElement cleanly
      }
    }

    // Fallback for environments where AudioContext decode isn't available
    const entry = getSoundCatalogEntry(soundId);
    if (!entry || typeof Audio === 'undefined') return;
    try {
      const audio = new Audio(entry.url);
      audio.volume = Math.max(0, Math.min(1, volume));
      this.activeHtmlAudio = audio;
      await audio.play();
    } catch {
      // Ignore autoplay blocks gracefully
    }
  }

  public release(): void {
    this.stopWebPlayback();
    this.bufferCache.clear();
    this.loadingPromises.clear();
    if (this.audioCtx) {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (Capacitor.isNativePlatform() && this.preloadedNative) {
      this.preloadedNative = false;
      AudioBridge.releaseAudio().catch(() => {});
    }
  }
}

export const audioManager = new AudioManagerImpl();

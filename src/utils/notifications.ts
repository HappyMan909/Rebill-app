import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type {
  AppSettings,
  ExternalNotificationChannelType,
  Language,
  PaidRecords,
  SoundId,
  SoundSettings,
  SubscriptionItem,
} from '../types';
import {
  AudioBridge,
  buildChannelId,
  createDefaultSoundSettings,
  migrateSoundSettings,
  type ChannelDescriptor,
} from './audioManager';
import {
  compareYearMonth,
  getEffectiveEndDate,
  getEffectiveStartDate,
  getItemDisplayAmount,
  getOccurrenceDayInMonth,
  isItemActive,
  isItemExpired,
  isItemPaidInMonth,
  isPrepaidCycle,
  parseIsoDate,
} from './calculations';
import { formatMoney, getTranslations } from './i18n';

function hashToNotificationId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // Keep positive 31-bit integer away from reserved IDs (1..999)
  return (Math.abs(h) % 2000000000) + 1000;
}

function getChannelMeta(
  type: ExternalNotificationChannelType,
  lang: Language
): { name: string; description: string; importance: number } {
  const t = getTranslations(lang);
  if (type === 'general') {
    return {
      name: t.channelGeneralTitle,
      description: t.channelGeneralDesc,
      importance: 3, // IMPORTANCE_DEFAULT
    };
  }
  if (type === 'upcoming') {
    return {
      name: t.channelUpcomingTitle,
      description: t.channelUpcomingDesc,
      importance: 4, // IMPORTANCE_HIGH
    };
  }
  return {
    name: t.channelDueTitle,
    description: t.channelDueDesc,
    importance: 4, // IMPORTANCE_HIGH
  };
}

export function buildChannelDescriptors(
  soundSettings: SoundSettings,
  lang: Language
): ChannelDescriptor[] {
  const types: ExternalNotificationChannelType[] = ['general', 'upcoming', 'due'];
  return types.map((type) => {
    const meta = getChannelMeta(type, lang);
    const sound = soundSettings.externalSounds[type];
    const id = soundSettings.channelIds[type] || buildChannelId(type, sound);
    return {
      id,
      name: meta.name,
      description: meta.description,
      sound,
      importance: meta.importance,
    };
  });
}

/**
 * Ensures all 3 Android notification channels exist without resetting or overwriting
 * user-customized channels.
 */
export async function ensureNotificationChannels(
  soundSettingsInput: SoundSettings | undefined,
  lang: Language
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const soundSettings = migrateSoundSettings(soundSettingsInput);
  const channels = buildChannelDescriptors(soundSettings, lang);
  try {
    await AudioBridge.ensureChannels({ channels });
  } catch {
    // Fallback to Capacitor LocalNotifications channel creation if native bridge is unavailable
    for (const ch of channels) {
      try {
        await LocalNotifications.createChannel({
          id: ch.id,
          name: ch.name,
          description: ch.description,
          importance: ch.importance as 1 | 2 | 3 | 4 | 5,
          visibility: 1,
          vibration: true,
          ...(ch.sound !== 'none' ? { sound: `${ch.sound}.ogg` } : {}),
        });
      } catch {
        // Ignore on unsupported platforms
      }
    }
  }
}

/**
 * Explicitly switches an external notification channel to a new .ogg sound (or Silent).
 * Called ONLY upon explicit user selection in Settings or "Restore Default Sounds".
 */
export async function applyExplicitChannelSoundChange(params: {
  type: ExternalNotificationChannelType;
  oldChannelId: string;
  newSound: SoundId;
  lang: Language;
}): Promise<string> {
  const newChannelId = buildChannelId(params.type, params.newSound);
  if (!Capacitor.isNativePlatform()) return newChannelId;

  const meta = getChannelMeta(params.type, params.lang);
  try {
    await AudioBridge.switchChannelSound({
      oldChannelId: params.oldChannelId !== newChannelId ? params.oldChannelId : undefined,
      channel: {
        id: newChannelId,
        name: meta.name,
        description: meta.description,
        sound: params.newSound,
        importance: meta.importance,
      },
    });
  } catch {
    // Ignore errors on non-Android platforms
  }
  return newChannelId;
}

export async function openSystemChannelSettings(
  type: ExternalNotificationChannelType,
  settings: AppSettings
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  const sounds = migrateSoundSettings(settings.sounds);
  await ensureNotificationChannels(sounds, settings.language);
  const channelId = sounds.channelIds[type];
  try {
    const res = await AudioBridge.openChannelSettings({ channelId });
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

export async function requestNotificationPermission(
  settings?: Pick<AppSettings, 'sounds' | 'language'>
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      try {
        const res = await Notification.requestPermission();
        return res === 'granted';
      } catch {
        return false;
      }
    }
    return typeof Notification !== 'undefined' && Notification.permission === 'granted';
  }

  try {
    await ensureNotificationChannels(
      settings?.sounds ?? createDefaultSoundSettings(),
      settings?.language ?? 'en'
    );
    const check = await LocalNotifications.checkPermissions();
    if (check.display === 'granted') return true;
    const req = await LocalNotifications.requestPermissions();
    return req.display === 'granted';
  } catch {
    return false;
  }
}

function parseTimeString(timeStr: string): { hour: number; minute: number } {
  const parts = (timeStr || '10:00').split(':').map(Number);
  const hour = Number.isFinite(parts[0]) ? Math.max(0, Math.min(23, parts[0])) : 10;
  const minute = Number.isFinite(parts[1]) ? Math.max(0, Math.min(59, parts[1])) : 0;
  return { hour, minute };
}

export function computeNextReminderFireDate(
  item: SubscriptionItem,
  paidRecords: PaidRecords,
  daysBefore: number,
  hour: number,
  minute: number,
  now: Date = new Date()
): { fireDate: Date; isDueOrOverdue: boolean } | null {
  if (!isItemActive(item, now)) return null;
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  // Prepaid passes: schedule ONLY relative to endDate (before expiration), NEVER monthly!
  if (isPrepaidCycle(item.cycle)) {
    if (isItemExpired(item, now)) return null;
    const endIso = getEffectiveEndDate(item);
    if (!endIso) return null;
    const end = parseIsoDate(endIso);
    const expiryStart = new Date(end.year, end.month0, end.day).getTime();
    const fireDate = new Date(end.year, end.month0, end.day - daysBefore, hour, minute, 0, 0);
    if (fireDate.getTime() > now.getTime() + 10000) {
      return {
        fireDate,
        isDueOrOverdue: daysBefore === 0 || expiryStart <= todayStart,
      };
    }
    return null;
  }

  const start = parseIsoDate(getEffectiveStartDate(item));
  const endIso = getEffectiveEndDate(item);
  const end = endIso ? parseIsoDate(endIso) : null;

  // Start scanning from whichever is later: current month or item's startDate month
  let y = now.getFullYear();
  let m0 = now.getMonth();
  if (compareYearMonth(start.year, start.month0, y, m0) > 0) {
    y = start.year;
    m0 = start.month0;
  }

  // Scan up to 24 months ahead to cover monthly, quarterly, semi_annual, yearly, and installments
  for (let attempt = 0; attempt < 24; attempt++) {
    if (end && compareYearMonth(y, m0, end.year, end.month0) > 0) {
      break;
    }

    const occDay = getOccurrenceDayInMonth(item, y, m0, now);
    if (occDay !== null) {
      const paid = isItemPaidInMonth(paidRecords, item.id, y, m0);
      if (!paid) {
        const dueDateStart = new Date(y, m0, occDay).getTime();
        const fireDate = new Date(y, m0, occDay - daysBefore, hour, minute, 0, 0);
        if (fireDate.getTime() > now.getTime() + 10000) {
          return {
            fireDate,
            isDueOrOverdue: daysBefore === 0 || dueDateStart <= todayStart,
          };
        }
      }
    }

    m0 += 1;
    if (m0 > 11) {
      m0 = 0;
      y += 1;
    }
  }

  return null;
}

function buildNotificationCopy(
  item: SubscriptionItem,
  daysBefore: number,
  settings: AppSettings
): { title: string; body: string } {
  const t = getTranslations(settings.language);
  const timing =
    daysBefore === 0
      ? t.notifTimingToday
      : daysBefore === 1
      ? t.notifTimingTomorrow
      : t.notifTimingInDays(daysBefore);

  if (isPrepaidCycle(item.cycle)) {
    return {
      title: t.notifExpiryTitle,
      body: t.notifExpiryBodyTemplate(item.name, timing),
    };
  }

  const amountInfo = getItemDisplayAmount(
    item,
    settings.currency,
    settings.usdToSarRate,
    settings.customRates
  );
  const formattedPrice = formatMoney(amountInfo.convertedAmount, settings.currency, settings.language);

  return {
    title: daysBefore === 0 ? t.notifDueTitle : t.notifUpcomingTitle,
    body: t.notifBodyTemplate(item.name, formattedPrice, timing),
  };
}

export async function sendInstallmentCompletedNotification(
  item: SubscriptionItem,
  settings: AppSettings
): Promise<void> {
  const t = getTranslations(settings.language);
  const title = t.notifInstallmentDoneTitle;
  const body = t.notifInstallmentDoneBody(item.name);

  if (!Capacitor.isNativePlatform()) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore on unsupported webviews
      }
    }
    return;
  }

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;
    const sounds = migrateSoundSettings(settings.sounds);
    await ensureNotificationChannels(sounds, settings.language);
    const channelId = sounds.channelIds.general;
    const channelSound = sounds.externalSounds.general;
    await LocalNotifications.schedule({
      notifications: [
        {
          id: hashToNotificationId(`${item.id}::completed`),
          title,
          body,
          channelId,
          ...(channelSound !== 'none' ? { sound: `${channelSound}.ogg` } : {}),
          smallIcon: 'ic_stat_rebill',
          schedule: {
            at: new Date(Date.now() + 800),
            allowWhileIdle: true,
          },
        },
      ],
    });
  } catch {
    // Gracefully ignore notification errors
  }
}

export async function cancelAllScheduledNotifications(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }
  } catch {
    // Gracefully ignore notification cancellation errors on unsupported devices
  }
}

export async function syncAllNotifications(
  items: SubscriptionItem[],
  paidRecords: PaidRecords,
  settings: AppSettings
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const sounds = migrateSoundSettings(settings.sounds);
    await ensureNotificationChannels(sounds, settings.language);

    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    // Cancel previously scheduled reminder notifications cleanly
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      const toCancel = pending.notifications
        .filter((n) => n.id >= 1000)
        .map((n) => ({ id: n.id }));
      if (toCancel.length > 0) {
        await LocalNotifications.cancel({ notifications: toCancel });
      }
    }

    const { hour, minute } = parseTimeString(settings.notificationTime);
    const toSchedule = [];

    for (const item of items) {
      if (!isItemActive(item)) continue;
      if (item.reminderEnabled === false) continue;

      const daysBefore =
        typeof item.reminderDaysBefore === 'number' && item.reminderDaysBefore >= 0
          ? Math.min(30, Math.round(item.reminderDaysBefore))
          : 1;

      const computed = computeNextReminderFireDate(
        item,
        paidRecords,
        daysBefore,
        hour,
        minute
      );
      if (!computed) continue;

      const channelType: ExternalNotificationChannelType = computed.isDueOrOverdue
        ? 'due'
        : 'upcoming';
      const channelId = sounds.channelIds[channelType];
      const channelSound = sounds.externalSounds[channelType];

      const { title, body } = buildNotificationCopy(item, daysBefore, settings);
      toSchedule.push({
        id: hashToNotificationId(item.id),
        title,
        body,
        channelId,
        ...(channelSound !== 'none' ? { sound: `${channelSound}.ogg` } : {}),
        smallIcon: 'ic_stat_rebill',
        schedule: {
          at: computed.fireDate,
          allowWhileIdle: true,
        },
        extra: { subscriptionId: item.id, channelType },
      });
    }

    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // Gracefully ignore notification errors on unsupported devices
  }
}

export async function sendTestNotification(
  lang: Language,
  settings?: AppSettings,
  channelType: ExternalNotificationChannelType = 'general'
): Promise<boolean> {
  const t = getTranslations(lang);
  const titleMap: Record<ExternalNotificationChannelType, string> = {
    general: t.testNotifGeneralTitle,
    upcoming: t.testNotifUpcomingTitle,
    due: t.testNotifDueTitle,
  };
  const bodyMap: Record<ExternalNotificationChannelType, string> = {
    general: t.testNotifGeneralBody,
    upcoming: t.testNotifUpcomingBody,
    due: t.testNotifDueBody,
  };

  const title = titleMap[channelType];
  const body = bodyMap[channelType];

  if (!Capacitor.isNativePlatform()) {
    if (typeof Notification !== 'undefined') {
      const granted = await requestNotificationPermission();
      if (granted) {
        new Notification(title, { body });
        return true;
      }
    }
    return false;
  }

  try {
    const sounds = migrateSoundSettings(settings?.sounds);
    const granted = await requestNotificationPermission({ sounds, language: lang });
    if (!granted) return false;

    const channelId = sounds.channelIds[channelType];
    const channelSound = sounds.externalSounds[channelType];
    const notifId = channelType === 'general' ? 777 : channelType === 'upcoming' ? 778 : 779;

    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifId,
          title,
          body,
          channelId,
          ...(channelSound !== 'none' ? { sound: `${channelSound}.ogg` } : {}),
          smallIcon: 'ic_stat_rebill',
          schedule: {
            at: new Date(Date.now() + 1500),
            allowWhileIdle: true,
          },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

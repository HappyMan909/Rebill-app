import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

const MIN_HAPTIC_GAP_MS = 32;

let hapticsEnabled = true;
let lastHapticAt = 0;

/**
 * Syncs native haptic feedback state with the app's sound/haptics preferences.
 * When disabled by user settings, all haptic calls become silent no-ops.
 */
export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}

function canTriggerHaptic(): boolean {
  if (!hapticsEnabled) return false;
  if (!Capacitor.isNativePlatform()) return false;
  const now = Date.now();
  if (now - lastHapticAt < MIN_HAPTIC_GAP_MS) return false;
  lastHapticAt = now;
  return true;
}

export function hapticLight(): void {
  if (!canTriggerHaptic()) return;
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

export function hapticSelection(): void {
  if (!canTriggerHaptic()) return;
  Haptics.selectionChanged().catch(() => {
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
  });
}

export function hapticMedium(): void {
  if (!canTriggerHaptic()) return;
  Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
}

export function hapticSuccess(): void {
  if (!canTriggerHaptic()) return;
  Haptics.notification({ type: NotificationType.Success }).catch(() => {});
}

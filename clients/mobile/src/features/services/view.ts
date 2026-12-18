import type { Translate } from '../../i18n/messages.ts';
import type { DeviceServiceStatus, DeviceStatus } from '@homora/device-contract';
import { serviceTone, TONE_WORDS } from '../../ui/status-color.ts';

export function headline(status: DeviceStatus, t: Translate) {
  const { total, offline, unknown } = status.summary;
  if (offline === 1) return t('oneOffline');
  if (offline > 1) return t('manyOffline', { count: offline });
  if (total === 0) return t('noServices');
  return unknown > 0 ? t('someUnknown') : t('allOnline');
}

/** The state in words: the light is never alone. A `stale` one says it was seen, not that it is. */
export function stateText(
  service: DeviceServiceStatus,
  t: Translate,
  formatTime: (iso: string) => string,
  stale = false,
) {
  const state = currentState(service, t, formatTime);
  return stale ? t('lastSeen', { state }) : state;
}

function currentState(
  service: DeviceServiceStatus,
  t: Translate,
  formatTime: (iso: string) => string,
) {
  if (service.maintenance) return t('maintenance');
  if (service.status === 'available') return t(service.degraded ? 'degraded' : 'online');
  if (service.status === 'unknown') return t('unknown');
  return service.downSince ? t('downSince', { time: formatTime(service.downSince) }) : t('offline');
}

/** A greeting for the hour of the day, for a home that feels like a home. */
export function greeting(hour: number, t: Translate) {
  if (hour >= 5 && hour < 12) return t('goodMorning');
  return hour >= 12 && hour < 18 ? t('goodAfternoon') : t('goodEvening');
}

/** The few words of a pill: how fast an online service answers, or else its state. */
export function pillText(service: DeviceServiceStatus, t: Translate) {
  const tone = serviceTone(service);
  return (tone === 'up' || tone === 'slow') && service.latencyMs !== null
    ? `${service.latencyMs} ms`
    : t(TONE_WORDS[tone]);
}

/** The width that splits `count` windows into rows of the same length, instead of a lone last one. */
export function balancedWidth(count: number, available: number, size: number, gap: number) {
  const fits = Math.max(1, Math.floor((available + gap) / (size + gap)));
  const perRow = Math.ceil(count / Math.ceil(Math.max(1, count) / fits));
  return Math.max(size, perRow * (size + gap) - gap);
}

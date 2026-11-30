import type { Translate } from '../../i18n/messages.ts';
import type { DeviceServiceStatus, DeviceStatus } from '@homora/device-contract';

export function headline(status: DeviceStatus, t: Translate) {
  const { total, offline, unknown } = status.summary;
  if (offline === 1) return t('oneOffline');
  if (offline > 1) return t('manyOffline', { count: offline });
  if (total === 0) return t('noServices');
  return unknown > 0 ? t('someUnknown') : t('allOnline');
}

/** The state in words: the light is never alone. */
export function stateText(
  service: DeviceServiceStatus,
  t: Translate,
  formatTime: (iso: string) => string,
) {
  if (service.maintenance) return t('maintenance');
  if (service.status === 'available') return t(service.degraded ? 'degraded' : 'online');
  if (service.status === 'unknown') return t('unknown');
  return service.downSince ? t('downSince', { time: formatTime(service.downSince) }) : t('offline');
}

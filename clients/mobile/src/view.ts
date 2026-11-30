import { nativeDark } from '@homora/design-tokens';
import type { Translate } from './messages.ts';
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
  if (service.status === 'available') return t('online');
  if (service.status === 'unknown') return t('unknown');
  return service.downSince ? t('downSince', { time: formatTime(service.downSince) }) : t('offline');
}

export type WidgetRow = { name: string; state: string; tone: DeviceServiceStatus['status'] };

/** Everything a home screen widget draws. Its layout runs alone, so the words travel with it. */
export type WidgetPalette = Pick<
  import('@homora/design-tokens').NativeColors,
  'ink' | 'muted' | 'card' | 'ok' | 'down'
>;

export type WidgetProps = {
  palette?: WidgetPalette;
  title: string;
  message: string;
  updated: string;
  online: string;
  offline: string;
  onlineLabel: string;
  offlineLabel: string;
  rows: WidgetRow[];
  more: string;
};

export const WIDGET_ROWS = 4;

const empty = (message: string, updated: string, t: Translate): WidgetProps => ({
  palette: nativeDark,
  title: t('appName'),
  message,
  updated,
  online: '–',
  offline: '–',
  onlineLabel: t('online'),
  offlineLabel: t('offline'),
  rows: [],
  more: '',
});

/** A failed refresh never keeps old numbers on screen as if they were current. */
export const widgetMessage = (message: string, updated: string, t: Translate) =>
  empty(message, updated, t);

export function widgetProps(
  status: DeviceStatus,
  t: Translate,
  formatTime: (iso: string) => string,
): WidgetProps {
  const rows = status.services.slice(0, WIDGET_ROWS).map((service) => ({
    name: service.name,
    state: service.maintenance
      ? t('maintenance')
      : t(
          service.status === 'available'
            ? 'online'
            : service.status === 'unavailable'
              ? 'offline'
              : 'unknown',
        ),
    tone: service.status,
  }));
  const hidden = status.services.length - rows.length;
  return {
    ...empty(status.services.length > 0 ? '' : t('noServices'), formatTime(status.generatedAt), t),
    online: `${status.summary.online}/${status.summary.total}`,
    offline: String(status.summary.offline),
    rows,
    more: hidden > 0 ? t('more', { count: hidden }) : '',
  };
}

import { nativeDark, nativeLight, type NativeColors } from '@homora/design-tokens';
import type { DeviceServiceStatus, DeviceStatus } from '@homora/device-contract';
import type { ThemePreference } from '../../data/theme-preference.ts';
import type { Translate } from '../../i18n/messages.ts';

export type WidgetRow = { name: string; state: string; tone: DeviceServiceStatus['status'] };

export type WidgetPalette = Pick<NativeColors, 'ink' | 'muted' | 'card' | 'ok' | 'down'>;

/** Everything a home screen widget draws. Its layout runs alone, so words and colors travel with it. */
export type WidgetProps = {
  /** `system` follows the theme of the home screen. */
  theme: ThemePreference;
  palettes: { light: WidgetPalette; dark: WidgetPalette };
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

const empty = (
  message: string,
  updated: string,
  t: Translate,
  theme: ThemePreference,
): WidgetProps => ({
  theme,
  palettes: { light: nativeLight, dark: nativeDark },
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
export const widgetMessage = (
  message: string,
  updated: string,
  t: Translate,
  theme: ThemePreference,
) => empty(message, updated, t, theme);

export function widgetProps(
  status: DeviceStatus,
  t: Translate,
  formatTime: (iso: string) => string,
  theme: ThemePreference,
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
    ...empty(
      status.services.length > 0 ? '' : t('noServices'),
      formatTime(status.generatedAt),
      t,
      theme,
    ),
    online: `${status.summary.online}/${status.summary.total}`,
    offline: String(status.summary.offline),
    rows,
    more: hidden > 0 ? t('more', { count: hidden }) : '',
  };
}

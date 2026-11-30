import { nativeDark, nativeLight, type NativeColors } from '@homora/design-tokens';
import type { DeviceServiceStatus, DeviceStatus } from '@homora/device-contract';
import type { ThemePreference, WidgetScope } from '../../data/preference-values.ts';
import type { Translate } from '../../i18n/messages.ts';

export type WidgetRow = {
  name: string;
  state: string;
  tone: DeviceServiceStatus['status'];
  /** What a tap on the row asks of the app: `open:` followed by a link of this app. */
  link: string;
};

export type WidgetPalette = Pick<NativeColors, 'ink' | 'muted' | 'card' | 'ok' | 'down'>;

/** Everything a home screen widget draws. Its layout runs alone, so words and colors travel with it. */
export type WidgetProps = {
  /** `system` follows the theme of the home screen. */
  theme: ThemePreference;
  /** What a tap outside the rows asks of the app. */
  link: string;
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

const OPEN_APP = 'open:homora://';

/** The choices of this phone that decide how widgets look and what they show. */
export type WidgetChoices = {
  theme: ThemePreference;
  scope: WidgetScope;
  favorites: ReadonlySet<number>;
};

const empty = (
  message: string,
  updated: string,
  t: Translate,
  theme: ThemePreference,
): WidgetProps => ({
  theme,
  link: OPEN_APP,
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

/** The services of the chosen scope. A group the server no longer has shows everything. */
function scoped(status: DeviceStatus, t: Translate, { scope, favorites }: WidgetChoices) {
  if (scope.kind === 'favorites')
    return {
      title: t('filterFavorites'),
      none: t('noFavorites'),
      services: status.services.filter((service) => favorites.has(service.id)),
    };
  const group =
    scope.kind === 'group' ? status.groups.find((item) => item.id === scope.id) : undefined;
  return {
    title: group?.name ?? t('appName'),
    none: t('noServices'),
    services: group
      ? status.services.filter((service) => service.groupId === group.id)
      : status.services,
  };
}

export function widgetProps(
  status: DeviceStatus,
  t: Translate,
  formatTime: (iso: string) => string,
  choices: WidgetChoices,
): WidgetProps {
  const { title, none, services } = scoped(status, t, choices);
  const rows = services.slice(0, WIDGET_ROWS).map((service) => ({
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
    link: `${OPEN_APP}service/${service.id}`,
  }));
  const hidden = services.length - rows.length;
  const count = (state: DeviceServiceStatus['status']) =>
    services.filter((service) => service.status === state).length;
  return {
    ...empty(services.length > 0 ? '' : none, formatTime(status.generatedAt), t, choices.theme),
    title,
    online: `${count('available')}/${services.length}`,
    offline: String(count('unavailable')),
    rows,
    more: hidden > 0 ? t('more', { count: hidden }) : '',
  };
}

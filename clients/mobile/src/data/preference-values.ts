export const THEMES = ['system', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEMES)[number];

/** Which services the home screen widgets show. */
export type WidgetScope = { kind: 'all' } | { kind: 'favorites' } | { kind: 'group'; id: number };

export const SERVICE_VIEWS = ['list', 'grid'] as const;
export type ServiceView = (typeof SERVICE_VIEWS)[number];

export const NOTIFICATION_CHOICES = ['off', 'all', 'favorites'] as const;
export type NotificationChoice = (typeof NOTIFICATION_CHOICES)[number];

export type Preferences = {
  theme: ThemePreference;
  /** The choice every widget shared before each one had its own; read once, after updating. */
  widgets: WidgetScope;
  notifications: NotificationChoice;
  /** New agent proposals; independent from service outage alerts. */
  proposalNotifications: boolean;
  proposalNotificationsVersion: number;
  /** Generic labels instead of names on widgets, shortcuts, notifications and the watch. */
  discreet: boolean;
  /** Whether answers of the server are kept to be read without a connection. */
  offlineHistory: boolean;
  /** How the services of the home are laid out. */
  servicesView: ServiceView;
};

const ALL: WidgetScope = { kind: 'all' };

const readScope = (value: unknown): WidgetScope => {
  const scope = (typeof value === 'object' && value !== null ? value : {}) as {
    kind?: unknown;
    id?: unknown;
  };
  if (scope.kind === 'favorites') return { kind: 'favorites' };
  return scope.kind === 'group' && typeof scope.id === 'number'
    ? { kind: 'group', id: scope.id }
    : ALL;
};

export function parsePreferences(text: string | null): Preferences {
  type Stored = {
    theme?: unknown;
    widgets?: unknown;
    notifications?: unknown;
    proposalNotifications?: unknown;
    proposalNotificationsVersion?: unknown;
    discreet?: unknown;
    offlineHistory?: unknown;
    servicesView?: unknown;
  } | null;
  let stored: Stored = null;
  try {
    stored = JSON.parse(text ?? 'null') as Stored;
  } catch {
    // An unreadable file counts as no choice.
  }
  return {
    theme: THEMES.find((item) => item === stored?.theme) ?? 'system',
    widgets: readScope(stored?.widgets),
    notifications: NOTIFICATION_CHOICES.find((item) => item === stored?.notifications) ?? 'off',
    proposalNotifications: stored?.proposalNotifications === true,
    proposalNotificationsVersion: typeof stored?.proposalNotificationsVersion === 'number' && Number.isSafeInteger(stored.proposalNotificationsVersion) && stored.proposalNotificationsVersion >= 0 ? stored.proposalNotificationsVersion : 0,
    discreet: stored?.discreet === true,
    offlineHistory: stored?.offlineHistory !== false,
    servicesView: SERVICE_VIEWS.find((item) => item === stored?.servicesView) ?? 'list',
  };
}

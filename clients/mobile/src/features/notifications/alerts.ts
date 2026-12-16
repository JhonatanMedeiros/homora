import * as Notifications from 'expo-notifications';
import type { DeviceStatus } from '@homora/device-contract';
import type { Connection } from '../../data/api';
import { loadFavorites } from '../../data/favorites';
import { readText, removeFile, writeText } from '../../data/files';
import { loadPreferences, savePreferences } from '../../data/preferences';
import { WATCHED_FILE as FILE } from '../../data/watched';
import type { NotificationChoice } from '../../data/preference-values';
import { formatTime, t } from '../../i18n/i18n';
import { favoriteIds } from '../services/cards';
import { parseWatched, serviceChanges } from './changes';
import { noticesFor, serviceLabel } from './notices';

const CHANNEL = 'outages';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const look = (pairing: string, status: DeviceStatus) =>
  serviceChanges(parseWatched(readText(FILE)), pairing, status.services);

/** Remembers what the person is seeing on screen, which needs no notification. */
export function recordSeen({ id }: Connection, status: DeviceStatus) {
  if (loadPreferences().notifications === 'off') return;
  writeText(FILE, JSON.stringify(look(id, status).seen));
}

/** Notifies what changed since the last look. For the background check. */
export async function notifyChanges({ id: pairing }: Connection, status: DeviceStatus) {
  const { notifications, discreet } = loadPreferences();
  if (notifications === 'off') return;
  const { seen, changes } = look(pairing, status);
  const favorites = favoriteIds(status.services, loadFavorites(pairing));
  const wanted = changes.filter(
    (change) => notifications === 'all' || favorites.has(change.service.id),
  );
  await Promise.all(
    noticesFor(wanted, t, formatTime, serviceLabel(t, discreet)).map(
      ({ id, title, body, serviceId }) =>
        Notifications.scheduleNotificationAsync({
          identifier: id,
          content: { title, body, data: { serviceId, pairing } },
          trigger: { channelId: CHANNEL },
        }),
    ),
  );
  // Written afterwards, so that a notification that failed is tried again.
  writeText(FILE, JSON.stringify(seen));
}

/** Asks Android for permission. The channel comes first, or Android 13 shows no question. */
async function allowNotifications() {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t('channelName'),
    importance: Notifications.AndroidImportance.HIGH,
  });
  return (await Notifications.requestPermissionsAsync()).granted;
}

export const notificationsAllowed = async () => (await Notifications.getPermissionsAsync()).granted;

/** Saves the choice. Returns false, changing nothing, when Android refuses notifications. */
export async function chooseNotifications(
  choice: NotificationChoice,
  current: { connection: Connection; status: DeviceStatus } | null,
) {
  if (choice !== 'off' && !(await allowNotifications())) return false;
  const wasOff = loadPreferences().notifications === 'off';
  savePreferences({ notifications: choice });
  if (wasOff && choice !== 'off') {
    // What is already down when turning them on is not news.
    removeFile(FILE);
    if (current) recordSeen(current.connection, current.status);
  }
  return true;
}

/** Notifications already shown keep their words, so turning discreet mode on removes them. */
export const dismissAlerts = () => Notifications.dismissAllNotificationsAsync();

/** Erases what was seen and removes the notifications still shown. */
export async function clearAlerts() {
  removeFile(FILE);
  await Notifications.dismissAllNotificationsAsync();
}

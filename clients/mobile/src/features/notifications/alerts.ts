import * as Notifications from 'expo-notifications';
import type { DeviceStatus } from '@homora/device-contract';
import { loadFavorites } from '../../data/favorites';
import { readText, removeFile, writeText } from '../../data/files';
import { loadPreferences, savePreferences } from '../../data/preferences';
import type { NotificationChoice } from '../../data/preference-values';
import { formatTime, t } from '../../i18n/i18n';
import { favoriteIds } from '../services/cards';
import { parseWatched, serviceChanges } from './changes';
import { noticesFor } from './notices';

const FILE = 'watched.json';
const CHANNEL = 'outages';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const look = (url: string, status: DeviceStatus) =>
  serviceChanges(parseWatched(readText(FILE)), url, status.services);

/** Remembers what the person is seeing on screen, which needs no notification. */
export function recordSeen(url: string, status: DeviceStatus) {
  if (loadPreferences().notifications === 'off') return;
  writeText(FILE, JSON.stringify(look(url, status).seen));
}

/** Notifies what changed since the last look. For the background check. */
export async function notifyChanges(url: string, status: DeviceStatus) {
  const { notifications } = loadPreferences();
  if (notifications === 'off') return;
  const { seen, changes } = look(url, status);
  const favorites = favoriteIds(status.services, loadFavorites(url));
  const wanted = changes.filter(
    (change) => notifications === 'all' || favorites.has(change.service.id),
  );
  await Promise.all(
    noticesFor(wanted, t, formatTime).map(({ id, title, body, serviceId }) =>
      Notifications.scheduleNotificationAsync({
        identifier: id,
        content: { title, body, data: { serviceId } },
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
  current: { url: string; status: DeviceStatus } | null,
) {
  if (choice !== 'off' && !(await allowNotifications())) return false;
  const wasOff = loadPreferences().notifications === 'off';
  savePreferences({ notifications: choice });
  if (wasOff && choice !== 'off') {
    // What is already down when turning them on is not news.
    removeFile(FILE);
    if (current) recordSeen(current.url, current.status);
  }
  return true;
}

/** Erases what was seen and removes the notifications still shown. */
export async function clearAlerts() {
  removeFile(FILE);
  await Notifications.dismissAllNotificationsAsync();
}

import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import type { FetchResult } from '../../data/api';
import { loadFavorites } from '../../data/favorites';
import { loadPreferences } from '../../data/preferences';
import { loadConnection } from '../../data/storage';
import { syncStatus } from '../../data/sync';
import { formatTime, t } from '../../i18n/i18n';
import { failureKey } from '../../i18n/messages';
import { notifyChanges } from '../notifications/alerts';
import { favoriteIds } from '../services/cards';
import { widgetMessage, widgetProps, type WidgetProps } from './props';
import { compactWidget, servicesWidget, summaryWidget } from './widgets';

// Named before the check also notified; renaming it would leave the old task registered.
const TASK = 'homora-widget-refresh';
/** The shortest period Android allows; the system may delay it to save battery. */
const MINUTES = 15;

function draw(props: WidgetProps) {
  if (Platform.OS !== 'android') return;
  try {
    servicesWidget.updateSnapshot(props);
    summaryWidget.updateSnapshot(props);
    compactWidget.updateSnapshot(props);
  } catch (error) {
    // The app keeps working when a widget cannot be drawn.
    console.warn('Could not update the widgets', error);
  }
}

export function showOnWidgets(result: FetchResult, serverUrl: string) {
  const { theme, widgets } = loadPreferences();
  if (!result.ok)
    return draw(
      widgetMessage(t(failureKey[result.failure]), formatTime(new Date().toISOString()), t, theme),
    );
  const favorites = favoriteIds(result.status.services, loadFavorites(serverUrl));
  draw(widgetProps(result.status, t, formatTime, { theme, scope: widgets, favorites }));
}

export const clearWidgets = () => draw(widgetMessage(t('openApp'), '', t, loadPreferences().theme));

/** Draws the widgets again, with numbers asked now: old ones are never shown as current. */
export async function refreshWidgets() {
  const connection = await loadConnection();
  if (!connection) return clearWidgets();
  const result = await syncStatus(connection);
  if (!result) return;
  showOnWidgets(result, connection.url);
  return { url: connection.url, result };
}

// Must be defined when the module loads: Android starts the app without a screen to run it.
TaskManager.defineTask(TASK, async () => {
  const refreshed = await refreshWidgets();
  if (refreshed && !refreshed.result.ok) return BackgroundTask.BackgroundTaskResult.Failed;
  if (refreshed?.result.ok) await notifyChanges(refreshed.url, refreshed.result.status);
  return BackgroundTask.BackgroundTaskResult.Success;
});

export const startBackgroundRefresh = () =>
  BackgroundTask.registerTaskAsync(TASK, { minimumInterval: MINUTES });

export async function stopBackgroundRefresh() {
  if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK);
}

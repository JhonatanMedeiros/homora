import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { loadConnection } from '../../data/storage';
import { syncStatus } from '../../data/sync';
import { notifyChanges } from '../notifications/alerts';
import { clearWidgets, showOnWidgets } from './draw-widgets';

// Named before the check also notified; renaming it would leave the old task registered.
const TASK = 'homora-widget-refresh';
/** The shortest period Android allows; the system may delay it to save battery. */
const MINUTES = 15;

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

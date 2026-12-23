import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { loadConnections } from '../../data/storage';
import { syncStatus } from '../../data/sync';
import { notifyChanges } from '../notifications/alerts';
import { notifyProposals } from '../notifications/proposal-alerts';
import { showAppearance, showPairing } from './home-screen';

// Named before the check also notified; renaming it would leave the old task registered. The
// refresh button of the widgets runs this same task.
const TASK = 'homora-widget-refresh';
/** The shortest period Android allows; the system may delay it to save battery. */
const MINUTES = 15;

/** Asks the server now and shows the answer on the home screen. */
export async function refreshWidgets() {
  const connections = await loadConnections();
  showAppearance();
  showPairing(connections);
  const [connection] = connections;
  if (!connection) return;
  const result = await syncStatus(connection);
  return result ? { connection, result } : undefined;
}

// Must be defined when the module loads: Android starts the app without a screen to run it.
TaskManager.defineTask(TASK, async () => {
  const refreshed = await refreshWidgets();
  try {
    if (refreshed?.result.ok) await notifyChanges(refreshed.connection, refreshed.result.status);
  } finally {
    if (refreshed) await notifyProposals(refreshed.connection.id).catch(() => {});
  }
  if (refreshed && !refreshed.result.ok) return BackgroundTask.BackgroundTaskResult.Failed;
  return BackgroundTask.BackgroundTaskResult.Success;
});

export const startBackgroundRefresh = () =>
  BackgroundTask.registerTaskAsync(TASK, { minimumInterval: MINUTES });

export async function stopBackgroundRefresh() {
  if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK);
}

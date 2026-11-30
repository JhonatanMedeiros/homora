import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { fetchStatus, type Connection, type FetchResult } from './api';
import { formatTime, t } from './i18n';
import { failureKey } from './messages';
import { loadConnection } from './storage';
import { widgetMessage, widgetProps, type WidgetProps } from './view';
import { compactWidget, servicesWidget, summaryWidget } from './widgets';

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

/** Asks the server and shows the answer on the widgets. */
export async function refresh(connection: Connection): Promise<FetchResult> {
  const result = await fetchStatus(connection);
  // The person may have disconnected while the server was answering.
  if ((await loadConnection())?.token !== connection.token) return result;
  draw(
    result.ok
      ? widgetProps(result.status, t, formatTime)
      : widgetMessage(t(failureKey[result.failure]), formatTime(new Date().toISOString()), t),
  );
  return result;
}

export const clearWidgets = () => draw(widgetMessage(t('openApp'), '', t));

// Must be defined when the module loads: Android starts the app without a screen to run it.
TaskManager.defineTask(TASK, async () => {
  const connection = await loadConnection();
  if (!connection) return BackgroundTask.BackgroundTaskResult.Success;
  const result = await refresh(connection);
  return result.ok
    ? BackgroundTask.BackgroundTaskResult.Success
    : BackgroundTask.BackgroundTaskResult.Failed;
});

export const startBackgroundRefresh = () =>
  BackgroundTask.registerTaskAsync(TASK, { minimumInterval: MINUTES });

export async function stopBackgroundRefresh() {
  if (await TaskManager.isTaskRegisteredAsync(TASK)) await BackgroundTask.unregisterTaskAsync(TASK);
}

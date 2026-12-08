import { wearSync } from '../../modules/wear-sync';
import { clearAlerts } from '../features/notifications/alerts';
import { clearWidgets } from '../features/widgets/draw-widgets';
import {
  refreshWidgets,
  startBackgroundRefresh,
  stopBackgroundRefresh,
} from '../features/widgets/background';
import type { Connection } from './api';
import { loadPreferences, savePreferences } from './preferences';

/** Optional steps must not keep the person from connecting or disconnecting. */
const attempt = (step: Promise<unknown> | undefined) =>
  step?.catch((error: unknown) => console.warn(error));

export function beginBackgroundRefresh() {
  void attempt(startBackgroundRefresh());
}

export function redrawWidgets() {
  void attempt(refreshWidgets());
}

/**
 * What belonged to the server being left goes: its widgets and notifications. The server now in
 * use, if any, gets the background refresh and the watch; with none, both stop.
 */
export async function leaveServer(active: Connection | undefined) {
  // A group belongs to the server being left.
  if (loadPreferences().widgets.kind === 'group') savePreferences({ widgets: { kind: 'all' } });
  clearWidgets();
  await attempt(clearAlerts());
  if (active) {
    void attempt(startBackgroundRefresh());
    void attempt(wearSync?.send(active.url, active.token));
  } else {
    void attempt(stopBackgroundRefresh());
    void attempt(wearSync?.clear());
  }
}

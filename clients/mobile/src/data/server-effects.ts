import { wearSync } from '../../modules/wear-sync';
import { clearAlerts, dismissAlerts } from '../features/notifications/alerts';
import {
  refreshWidgets,
  startBackgroundRefresh,
  stopBackgroundRefresh,
} from '../features/widgets/background';
import { showAppearance, showPairing } from '../features/widgets/home-screen';
import type { Connection } from './api';
import { history } from './offline-history';
import { forgetPairing } from './pairing-data';
import { loadPreferences, savePreferences } from './preferences';
export { revokeRemovedReviewCredentials } from './review-lifecycle';

/** Optional steps must not keep the person from connecting or disconnecting. */
const attempt = (step: Promise<unknown> | undefined) =>
  step?.catch((error: unknown) => console.warn(error));

export function beginBackgroundRefresh() {
  void attempt(startBackgroundRefresh());
}

/** Shows the stored pairing on the home screen when the app starts. */
export function showStored(servers: readonly Connection[]) {
  showAppearance();
  showPairing(servers);
  history.keepOnly(servers[0]?.id ?? null);
}

/** Forgets the pairings removed, pushed out by a new one or given another token. */
export function forgetLeft(previous: readonly Connection[], next: readonly Connection[]) {
  for (const { id } of previous)
    if (!next.some((server) => server.id === id)) forgetPairing(id);
}

/** Names leave every surface that is seen without opening the app, the watch included. */
export function applyDiscreet(discreet: boolean) {
  savePreferences({ discreet });
  showAppearance();
  void attempt(wearSync?.setDiscreet(discreet));
  if (discreet) void attempt(dismissAlerts());
}

export function redrawWidgets() {
  void attempt(refreshWidgets());
}

/**
 * What belonged to the server being left goes: what it showed on the home screen and its
 * notifications. The server now in use, if any, gets the background refresh and the watch; with
 * none, both stop.
 */
export async function leaveServer(servers: readonly Connection[]) {
  const [active] = servers;
  showPairing(servers);
  await attempt(clearAlerts());
  if (active) {
    void attempt(startBackgroundRefresh());
    void attempt(wearSync?.setDiscreet(loadPreferences().discreet));
    void attempt(wearSync?.send(active.url, active.token, active.id));
  } else {
    void attempt(stopBackgroundRefresh());
    void attempt(wearSync?.clear());
  }
}

import { showOnHomeScreen } from '../features/widgets/home-screen';
import { fetchStatus, type Connection, type FetchResult } from './api';
import { sameConnection } from './connections';
import { history, purgeHistory } from './offline-history';
import { forgetPairing } from './pairing-data';
import { createReader } from './reader';
import { loadConnection } from './storage';

function accept(connection: Connection, result: FetchResult) {
  if (result.ok) history.saveStatus(connection.id, result.status);
  // A refused token no longer gives access to what was read with it.
  else if (result.failure === 'unauthorized') purgeHistory();
  if (!result.ok && result.revoked) forgetPairing(connection.id);
  showOnHomeScreen(connection.id, result);
}

const reader = createReader({
  current: loadConnection,
  same: sameConnection,
  ask: (connection: Connection) => fetchStatus(connection),
  accept,
});

/**
 * The only way the app asks the server for its status, for screens, widgets and the background task
 * alike. It returns null when the answer no longer belongs to the server in use.
 */
export const syncStatus = reader.read;
/** Whatever was read with the connection being left goes, and so does what is still arriving. */
export function connectionChanged() {
  reader.changed();
  purgeHistory();
}
export const connectionGeneration = reader.generation;

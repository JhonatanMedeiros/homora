import { fetchStatus, type Connection, type FetchResult } from './api';
import { clearAnswer, saveAnswer } from './cache';
import { sameConnection } from './connections';
import { loadConnection } from './storage';

/**
 * The only way the app asks the server, for screens and the background task alike. It returns null
 * when the person disconnected or changed the connection while the server was answering: that
 * answer must not be kept or shown.
 */
export async function syncStatus(connection: Connection): Promise<FetchResult | null> {
  const result = await fetchStatus(connection);
  if (!sameConnection(await loadConnection(), connection)) return null;
  if (result.ok) saveAnswer(connection.url, result.status);
  // A refused token no longer gives access to what was read with it.
  else if (result.failure === 'unauthorized') clearAnswer();
  return result;
}

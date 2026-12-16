import * as SecureStore from 'expo-secure-store';
import type { Connection } from './api';
import { identify, parseConnections, serializeConnections } from './connections';
import { adoptFavorites } from './favorites';
import { adoptLastAnswer } from './offline-history';
import { adoptWatched } from './watched';

const KEY = 'homora-connection';

async function read(): Promise<Connection[]> {
  try {
    const { connections, added } = identify(parseConnections(await SecureStore.getItemAsync(KEY)));
    if (added.length > 0) {
      await SecureStore.setItemAsync(KEY, serializeConnections(connections));
      for (const { url, id } of added) {
        adoptFavorites(url, id);
        adoptLastAnswer(url, id);
        adoptWatched(url, id);
      }
    }
    return connections;
  } catch {
    // An unreadable entry (for example after restoring the phone) asks to connect again.
    return [];
  }
}

let reading: Promise<Connection[]> | null = null;

/** The first one is in use. Readers share one read, so no entry is given two ids. */
export function loadConnections(): Promise<Connection[]> {
  reading ??= read().finally(() => {
    reading = null;
  });
  return reading;
}

export const loadConnection = async (): Promise<Connection | null> =>
  (await loadConnections())[0] ?? null;

export const saveConnections = (connections: Connection[]) =>
  connections.length > 0
    ? SecureStore.setItemAsync(KEY, serializeConnections(connections))
    : SecureStore.deleteItemAsync(KEY);

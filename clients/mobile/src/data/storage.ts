import * as SecureStore from 'expo-secure-store';
import type { Connection } from './api';
import { parseConnections, serializeConnections } from './connections';

const KEY = 'homora-connection';

/** The first one is in use. */
export async function loadConnections(): Promise<Connection[]> {
  try {
    return parseConnections(await SecureStore.getItemAsync(KEY));
  } catch {
    // An unreadable entry (for example after restoring the phone) asks to connect again.
    return [];
  }
}

export const loadConnection = async (): Promise<Connection | null> =>
  (await loadConnections())[0] ?? null;

export const saveConnections = (connections: Connection[]) =>
  connections.length > 0
    ? SecureStore.setItemAsync(KEY, serializeConnections(connections))
    : SecureStore.deleteItemAsync(KEY);

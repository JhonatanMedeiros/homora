import * as SecureStore from 'expo-secure-store';
import type { Connection } from './api';
import { parseConnections, serializeConnections } from './connections';

const KEY = 'homora-connection';

export async function loadConnection(): Promise<Connection | null> {
  try {
    return parseConnections(await SecureStore.getItemAsync(KEY))[0] ?? null;
  } catch {
    // An unreadable entry (for example after restoring the phone) asks to connect again.
    return null;
  }
}

export const saveConnection = (connection: Connection) =>
  SecureStore.setItemAsync(KEY, serializeConnections([connection]));

export const clearConnection = () => SecureStore.deleteItemAsync(KEY);

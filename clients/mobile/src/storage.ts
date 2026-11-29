import * as SecureStore from 'expo-secure-store';
import type { Connection } from './api';

const KEY = 'homora-connection';

export async function loadConnection(): Promise<Connection | null> {
  try {
    const value: unknown = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? 'null');
    const connection = value as Partial<Connection> | null;
    return typeof connection?.url === 'string' && typeof connection.token === 'string'
      ? { url: connection.url, token: connection.token }
      : null;
  } catch {
    // An unreadable entry (for example after restoring the phone) asks to connect again.
    return null;
  }
}

export const saveConnection = (connection: Connection) =>
  SecureStore.setItemAsync(KEY, JSON.stringify(connection));

export const clearConnection = () => SecureStore.deleteItemAsync(KEY);

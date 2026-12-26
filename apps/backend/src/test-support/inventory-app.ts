import { createDatabase, getSqliteHandle } from '@homora/db';
import { vi } from 'vitest';
import { createApp } from '../app.js';
import { createServiceConfiguration } from '../modules/services/index.js';
import { createTestSession } from './test-auth.js';

const ORIGIN = 'http://localhost:5173';
type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

/** An application with one signed-in person and helpers to fill the inventory through its API. */
export async function inventoryApp(
  path = ':memory:',
  options: Parameters<typeof createApp>[6] = {},
) {
  const database = createDatabase(path);
  const { auth, cookie } = createTestSession();
  // No periodic checks: the timers scheduled while the app is built are dropped with the clock.
  vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] });
  const app = createApp(database.db, 5173, auth, undefined, undefined, undefined, options);
  vi.useRealTimers();
  const sqlite = getSqliteHandle(database.db);
  const headers = { origin: ORIGIN, cookie };
  const call = (method: Method, url: string, payload?: object) =>
    app.inject({ method, url, headers, payload });
  /** Fails the test with the answer when a setup request is refused. */
  const send = async <T = Record<string, never>>(method: Method, url: string, payload?: object) => {
    const response = await call(method, url, payload);
    if (response.statusCode >= 300)
      throw new Error(`${method} ${url} answered ${response.statusCode} ${response.body}`);
    return response.json() as T;
  };
  const asset = (name: string, category = 'category-nas', more: object = {}) =>
    send<{ uid: string; version: number }>('POST', '/api/inventory/assets', {
      name,
      categoryUid: category,
      ...more,
    });
  const service = (name: string, url: string) =>
    createServiceConfiguration(sqlite).createService(
      { name, url, category: 'Lab', allowPrivate: false },
      null,
    ).id;
  const close = async () => {
    await app.close();
    database.close();
  };
  return { app, sqlite, database, headers, cookie, call, send, asset, service, close };
}
export type InventoryApp = Awaited<ReturnType<typeof inventoryApp>>;

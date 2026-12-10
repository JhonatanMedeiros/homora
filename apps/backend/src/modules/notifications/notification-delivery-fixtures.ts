import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createVault } from '../../core/vault.js';
import { createNotificationChannels } from './notification-channels.js';
import type { NotificationEvent } from './notification-transitions.js';

export const service = {
  id: 1,
  name: 'Example',
  category: 'Home',
  url: 'https://service.example',
  description: '',
};

export const downEvent = (at = '2026-01-01T00:00:00.000Z'): NotificationEvent => ({
  event: 'down',
  service: { id: service.id, name: service.name, category: service.category },
  status: 'unavailable',
  reason: 'no-response',
  httpStatus: null,
  latencyMs: null,
  at,
});

export function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'homora-notif-delivery-'));
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  const channels = createNotificationChannels(db, createVault(join(dir, 'db.sqlite')));
  const saveWebhook = (name: string, destination: string) =>
    channels.save({
      name,
      type: 'webhook',
      enabled: true,
      allowPrivate: false,
      includeUrl: false,
      destination,
    })!;
  const cleanup = () => {
    database.close();
    rmSync(dir, { recursive: true, force: true });
  };
  return { db, channels, saveWebhook, cleanup };
}

export function makeAbortAwareSleep(onEnter: () => void, onAbort: () => void) {
  return (_ms: number, signal: AbortSignal) =>
    new Promise<void>((resolve) => {
      onEnter();
      if (signal.aborted) {
        onAbort();
        resolve();
        return;
      }
      signal.addEventListener(
        'abort',
        () => {
          onAbort();
          resolve();
        },
        { once: true },
      );
    });
}

export const noopSleep = () => Promise.resolve();

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { Service } from '@homora/shared';
import { afterEach, expect, it, vi } from 'vitest';
import * as network from '../../../core/network/network-request.js';
import { createNotifications } from '../notifications.js';
import { createVault } from '../../../core/vault.js';
import type { ServiceStatus } from '../../monitoring/index.js';

const service = {
  id: 1,
  name: 'Example',
  category: 'Home',
  url: 'https://service.example',
  description: '',
} as Service;
const status = (value: 'available' | 'unavailable', minute: number): ServiceStatus => ({
  status: value,
  reason: value === 'available' ? 'responding' : 'no-response',
  httpStatus: null,
  latencyMs: null,
  lastAttempt: new Date(Date.UTC(2026, 0, 1, 0, minute)).toISOString(),
});
const input = {
  name: 'Example',
  type: 'webhook',
  enabled: true,
  allowPrivate: false,
  includeUrl: false,
  destination: 'https://hooks.example/private-token',
};
afterEach(() => vi.restoreAllMocks());

it('rolls back the transition when durable delivery cannot be queued', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-notification-atomic-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  db.exec(`
    INSERT INTO monitors(id,name) VALUES(1,'Example');
    INSERT INTO services(id,url,category,description) VALUES(1,'https://service.example','Home','');
  `);
  const notifier = createNotifications(db, createVault(path));
  try {
    notifier.save(input);
    db.exec(`CREATE TRIGGER fail_alert_queue BEFORE INSERT ON alert_delivery_jobs
      BEGIN SELECT RAISE(ABORT, 'synthetic storage failure'); END`);
    expect(() => notifier.publish([service], { 1: status('unavailable', 0) })).toThrow(
      'synthetic storage failure',
    );
    expect(db.prepare('SELECT COUNT(*) AS n FROM notification_states').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_jobs').get()).toEqual({ n: 0 });
  } finally {
    await notifier.stop();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

async function checkRateLimit(
  app: ReturnType<(typeof import('../../../app.js'))['createApp']>,
  id: number,
  headers: Record<string, string>,
) {
  const responses = await Promise.all(
    Array.from({ length: 5 }, () =>
      app.inject({
        method: 'POST',
        url: `/api/notifications/channels/${id}/test`,
        headers,
      }),
    ),
  );
  expect(responses.map((response) => response.statusCode)).toEqual([502, 502, 502, 502, 502]);
  const limited = await app.inject({
    method: 'POST',
    url: `/api/notifications/channels/${id}/test`,
    headers,
  });
  expect(limited.statusCode).toBe(429);
}

it('records channel tests safely and limits repeated tests per channel', async () => {
  const { createApp } = await import('../../../app.js');
  const { createTestSession } = await import('../../../test-support/test-auth.js');
  const dir = mkdtempSync(join(tmpdir(), 'homora-notification-test-history-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth, createVault(path));
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 403, body: 'synthetic-remote-secret' });
  try {
    const headers = { cookie, origin: 'http://localhost:5173' };
    const created = await app.inject({
      method: 'POST',
      url: '/api/notifications/channels',
      headers,
      payload: input,
    });
    expect(created.statusCode).toBe(201);
    const id = created.json().id;
    await checkRateLimit(app, id, headers);
    expect(send).toHaveBeenCalledTimes(5);
    const history = await app.inject({ method: 'GET', url: '/api/alerts/deliveries', headers });
    expect(history.statusCode).toBe(200);
    expect(history.json().items).toHaveLength(5);
    expect(history.json().items[0]).toMatchObject({
      kind: 'test',
      state: 'failed',
      lastError: 'HTTP 403',
    });
    expect(history.body).not.toContain('private-token');
    expect(history.body).not.toContain('synthetic-remote-secret');
  } finally {
    await app.close();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

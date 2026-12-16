import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { Service } from '@homora/shared';
import { afterEach, expect, it, vi } from 'vitest';
import * as network from '../../../core/network/network-request.js';
import { createVault } from '../../../core/vault.js';
import { createNotifications } from '../notifications.js';
import { createAlertRoutingStore } from '../routing/alert-routing-store.js';

afterEach(() => vi.restoreAllMocks());

function configure(
  db: ReturnType<typeof getSqliteHandle>,
  notifier: ReturnType<typeof createNotifications>,
  now: number,
) {
  const channel = notifier.save({
    name: 'Hook',
    type: 'webhook',
    enabled: true,
    allowPrivate: false,
    includeUrl: false,
    destination: 'https://hooks.example/secret',
  })!;
  createAlertRoutingStore(db).save({
    priority: 1,
    enabled: true,
    selector: {},
    action: { kind: 'deliver', channelIds: [channel.id] },
    followUps: [{ kind: 'reminder', delayMs: 60_000, channelIds: [channel.id], repeats: 0 }],
  });
  const service = {
    id: 1,
    name: 'Probe',
    category: 'Home',
    url: 'https://service.example',
    description: '',
  } as Service;
  notifier.publish([service], {
    1: {
      status: 'unavailable',
      reason: 'no-response',
      httpStatus: null,
      latencyMs: null,
      lastAttempt: new Date(now).toISOString(),
    },
  });
}

it('sends a reminder through the configured channel and records its accepted outcome', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-follow-up-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  let now = Date.parse('2026-12-07T12:00:00Z');
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  db.exec(`INSERT INTO monitors(id,name) VALUES(1,'Probe');
    INSERT INTO services(id,url,category,description) VALUES(1,'https://service.example','Home','');
    INSERT INTO service_incidents(id,service_id,started_at,reason) VALUES(1,1,${now},'no-response')`);
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  const notifier = createNotifications(db, createVault(path));
  try {
    configure(db, notifier, now);
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state FROM alert_delivery_jobs').get()).toEqual({
        state: 'accepted',
      }),
    );
    now += 60_000;
    notifier.reconcile();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(JSON.parse(send.mock.calls[1][2]!.jsonBody!).followUp).toEqual({
      kind: 'reminder',
      step: 0,
      occurrence: 0,
      incidentId: 1,
    });
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state FROM alert_follow_ups').get()).toEqual({
        state: 'delivered',
      }),
    );
  } finally {
    await notifier.stop();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

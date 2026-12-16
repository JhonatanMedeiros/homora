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

it('records an active silence and never sends an isolated recovery after the silence expires', async () => {
  const { createAlertControlsStore } = await import('../controls/alert-controls-store.js');
  const dir = mkdtempSync(join(tmpdir(), 'homora-silenced-recovery-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  db.exec(
    "INSERT INTO monitors(id,name) VALUES(1,'Example'); INSERT INTO services(id,url,category,description) VALUES(1,'https://service.example','Home','')",
  );
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  const notifier = createNotifications(db, createVault(path));
  try {
    notifier.save(input);
    const controls = createAlertControlsStore(db);
    const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1' };
    const silence = controls.createSilence(
      { selector: { monitorIds: [1] }, reason: 'Investigating', durationMs: 60_000 },
      writer,
      Date.now(),
    );
    notifier.publish([service], { 1: status('unavailable', 0) });
    expect(db.prepare('SELECT outcome,silence_id FROM alert_decisions').get()).toEqual({
      outcome: 'suppressed',
      silence_id: silence.id,
    });
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_jobs').get()).toEqual({ n: 0 });
    controls.cancelSilence(silence.id, writer, Date.now());
    notifier.publish([service], { 1: status('available', 1) });
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state,last_error FROM alert_delivery_jobs').get()).toEqual({
        state: 'cancelled',
        last_error: 'Opening not delivered',
      }),
    );
    expect(send).not.toHaveBeenCalled();
  } finally {
    await notifier.stop();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('sends one current opening when a silence ends and the incident is still open', async () => {
  const { createAlertControlsStore } = await import('../controls/alert-controls-store.js');
  const dir = mkdtempSync(join(tmpdir(), 'homora-silence-resume-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  db.exec(
    "INSERT INTO monitors(id,name) VALUES(1,'Example'); INSERT INTO services(id,url,category,description) VALUES(1,'https://service.example','Home','')",
  );
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  const notifier = createNotifications(db, createVault(path));
  try {
    notifier.save(input);
    const controls = createAlertControlsStore(db);
    const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1' };
    const silence = controls.createSilence(
      { selector: { monitorIds: [1] }, reason: 'Investigating', durationMs: 60_000 },
      writer,
      Date.now(),
    );
    notifier.publish([service], { 1: status('unavailable', 0) });
    expect(send).not.toHaveBeenCalled();
    controls.cancelSilence(silence.id, writer, Date.now());
    notifier.reconcile();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    notifier.reconcile();
    expect(send).toHaveBeenCalledTimes(1);
    notifier.publish([service], { 1: status('available', 1) });
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(JSON.parse(send.mock.calls[1][2]!.jsonBody!).event).toBe('up');
  } finally {
    await notifier.stop();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('retries only the affected channel when a silence ends while its outage remains open', async () => {
  const { createAlertControlsStore } = await import('../controls/alert-controls-store.js');
  const dir = mkdtempSync(join(tmpdir(), 'homora-silence-pending-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  db.exec(
    "INSERT INTO monitors(id,name) VALUES(1,'Example'); INSERT INTO services(id,url,category,description) VALUES(1,'https://service.example','Home','')",
  );
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValueOnce({ status: 503, body: '' })
    .mockResolvedValue({ status: 200, body: '' });
  const notifier = createNotifications(db, createVault(path), undefined, {
    retryBaseDelayMs: 60_000,
  });
  try {
    notifier.save(input);
    notifier.publish([service], { 1: status('unavailable', 0) });
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state FROM alert_delivery_jobs').get()).toEqual({
        state: 'pending',
      }),
    );
    const controls = createAlertControlsStore(db);
    const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1' };
    const silence = controls.createSilence(
      { selector: { monitorIds: [1] }, reason: 'Investigating', durationMs: 60_000 },
      writer,
      Date.now(),
    );
    db.prepare('UPDATE alert_delivery_jobs SET due_at=?').run(Date.now());
    notifier.reconcile();
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state FROM alert_delivery_jobs').get()).toEqual({
        state: 'cancelled',
      }),
    );
    expect(send).toHaveBeenCalledTimes(1);
    controls.cancelSilence(silence.id, writer, Date.now());
    notifier.reconcile();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_jobs').get()).toEqual({ n: 2 });
  } finally {
    await notifier.stop();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('delays an outage until its notification window without altering monitoring', async () => {
  const { createAlertRoutingStore } = await import('../routing/alert-routing-store.js');
  const dir = mkdtempSync(join(tmpdir(), 'homora-notification-window-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  db.exec(
    "INSERT INTO monitors(id,name) VALUES(1,'Example'); INSERT INTO services(id,url,category,description) VALUES(1,'https://service.example','Home','')",
  );
  let now = Date.parse('2026-12-07T12:00:00Z');
  vi.spyOn(Date, 'now').mockImplementation(() => now);
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  const notifier = createNotifications(db, createVault(path));
  try {
    const channel = notifier.save(input)!;
    createAlertRoutingStore(db).save({
      priority: 1,
      enabled: true,
      selector: {},
      action: { kind: 'deliver', channelIds: [channel.id] },
      schedule: {
        timeZone: 'UTC',
        windows: [{ day: 1, startMinute: 18 * 60, endMinute: 19 * 60 }],
      },
    });
    notifier.publish([service], { 1: status('unavailable', 0) });
    expect(send).not.toHaveBeenCalled();
    expect(db.prepare('SELECT state,due_at FROM alert_delivery_jobs').get()).toEqual({
      state: 'pending',
      due_at: Date.parse('2026-12-07T18:00:00Z'),
    });
    expect(db.prepare('SELECT COUNT(*) AS n FROM service_maintenance').get()).toEqual({ n: 0 });
    now = Date.parse('2026-12-07T18:00:00Z');
    notifier.reconcile();
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
  } finally {
    await notifier.stop();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('does not send a stale outage and recovery when both occur outside the notification window', async () => {
  const { createAlertRoutingStore } = await import('../routing/alert-routing-store.js');
  const dir = mkdtempSync(join(tmpdir(), 'homora-notification-window-recovery-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  db.exec(
    "INSERT INTO monitors(id,name) VALUES(1,'Example'); INSERT INTO services(id,url,category,description) VALUES(1,'https://service.example','Home','')",
  );
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-07T12:00:00Z'));
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  const notifier = createNotifications(db, createVault(path));
  try {
    const channel = notifier.save(input)!;
    createAlertRoutingStore(db).save({
      priority: 1,
      enabled: true,
      selector: {},
      action: { kind: 'deliver', channelIds: [channel.id] },
      schedule: {
        timeZone: 'UTC',
        windows: [{ day: 1, startMinute: 18 * 60, endMinute: 19 * 60 }],
      },
    });
    notifier.publish([service], { 1: status('unavailable', 0) });
    notifier.publish([service], { 1: status('available', 1) });
    expect(
      db.prepare('SELECT state,last_error FROM alert_delivery_jobs ORDER BY id').all(),
    ).toEqual([
      { state: 'cancelled', last_error: 'Recovered before notification window' },
      { state: 'cancelled', last_error: 'Opening not delivered' },
    ]);
    expect(send).not.toHaveBeenCalled();
  } finally {
    await notifier.stop();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

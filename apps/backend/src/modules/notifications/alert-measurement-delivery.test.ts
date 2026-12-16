import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, expect, it, vi } from 'vitest';
import * as network from '../../core/network/network-request.js';
import { createNotifications } from './notifications.js';
import { createVault } from '../../core/vault.js';

const input = {
  name: 'Example',
  type: 'webhook',
  enabled: true,
  allowPrivate: false,
  includeUrl: false,
  destination: 'https://hooks.example/private-token',
};
afterEach(() => vi.restoreAllMocks());

it('records measurement events without broadcasting by default and delivers an explicitly routed incident and recovery', async () => {
  const { createAlertRoutingStore } = await import('./routing/alert-routing-store.js');
  const dir = mkdtempSync(join(tmpdir(), 'homora-measurement-routing-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  const notifier = createNotifications(db, createVault(path));
  try {
    const channel = notifier.save(input)!;
    const insert =
      db.prepare(`INSERT INTO measurement_incidents(started_at,reason,failing,measured,monitors)
      VALUES(1,'no-response',4,4,'[]')`);
    const first = Number(insert.run().lastInsertRowid);
    notifier.enqueueMeasurement('down', 'Homora', 4, Date.now(), first);
    expect(db.prepare('SELECT outcome FROM alert_decisions').get()).toEqual({
      outcome: 'no-channels',
    });
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_jobs').get()).toEqual({ n: 0 });
    db.prepare('UPDATE measurement_incidents SET ended_at=2 WHERE id=?').run(first);
    createAlertRoutingStore(db).save({
      priority: 1,
      enabled: true,
      selector: { eventTypes: ['measurement-down', 'measurement-up'] },
      action: { kind: 'deliver', channelIds: [channel.id] },
    });
    const second = Number(insert.run().lastInsertRowid);
    notifier.enqueueMeasurement('down', 'Homora', 4, Date.now(), second);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    db.prepare('UPDATE measurement_incidents SET ended_at=2 WHERE id=?').run(second);
    notifier.enqueueMeasurement('up', 'Homora', 4, Date.now(), second);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    const decisions = db
      .prepare('SELECT id,opening_decision_id AS openingId FROM alert_decisions ORDER BY id')
      .all();
    expect(decisions[2].openingId).toBe(decisions[1].id);
  } finally {
    await notifier.stop();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

async function checkAgentSilence(stillOpen: boolean) {
  const { createAlertControlsStore } = await import('./controls/alert-controls-store.js');
  const dir = mkdtempSync(join(tmpdir(), 'homora-agent-silence-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  const notifier = createNotifications(db, createVault(path));
  try {
    notifier.save(input);
    const controls = createAlertControlsStore(db);
    const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1' };
    const silence = controls.createSilence(
      { selector: { eventTypes: ['agent-down'] }, reason: 'Investigating', durationMs: 60_000 },
      writer,
      Date.now(),
    );
    const created = db
      .prepare(`INSERT INTO measurement_incidents(started_at,reason,failing,measured,monitors,source_id)
      VALUES(1,'agent-silent',1,1,'[]','synthetic-agent')`)
      .run();
    const incidentId = Number(created.lastInsertRowid);
    notifier.enqueueAgentSilence('down', 'Agent', 1, Date.now(), incidentId);
    if (!stillOpen) {
      db.prepare('UPDATE measurement_incidents SET ended_at=2 WHERE id=?').run(incidentId);
      notifier.enqueueAgentSilence('up', 'Agent', 1, Date.now(), incidentId);
    }
    controls.cancelSilence(silence.id, writer, Date.now());
    notifier.reconcile();
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state FROM alert_delivery_jobs').get()).toEqual({
        state: stillOpen ? 'accepted' : 'cancelled',
      }),
    );
    expect(send).toHaveBeenCalledTimes(Number(stillOpen));
    const decisions = db
      .prepare('SELECT id,opening_decision_id AS openingId FROM alert_decisions ORDER BY id')
      .all();
    expect(decisions.map((decision) => decision.openingId)).toEqual(
      stillOpen ? [null] : [null, decisions[0].id],
    );
  } finally {
    await notifier.stop();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

it.each([false, true])('reconciles agent silence while open=%s', checkAgentSilence);

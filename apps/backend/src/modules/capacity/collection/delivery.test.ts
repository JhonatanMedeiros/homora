import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createInbox } from '../../notifications/index.js';
import { createCapacityStore } from '../storage/store.js';
import { createCapacityDeliveryWorker } from './delivery.js';

function holdFirstEight(started: number, releases: (() => void)[]) {
  return started <= 8
    ? new Promise<void>((resolve) => {
        releases.push(resolve);
      })
    : Promise.resolve();
}
function outcome(fail: boolean): Promise<'failed' | 'delivered'> {
  return Promise.resolve(fail ? 'failed' : 'delivered');
}
function nextRetry(index: number) {
  return index === 0 ? 2_000 : 0;
}

type Store = ReturnType<typeof createCapacityStore>;
function registerSeries(store: Store, id: string, resourceKey: string, resourceName: string) {
  store.register({
    id,
    sourceKind: 'agent',
    sourceId: 'a',
    resourceKey,
    resourceName,
    metric: 'memory',
    unit: 'bytes',
    generation: 1,
    intervalMs: 60_000,
    createdAt: 0,
  });
}
function configureAlert(store: Store, id: string) {
  store.configure(
    id,
    {
      attention: 80,
      critical: 90,
      attentionRecovery: 75,
      criticalRecovery: 85,
      enterMs: 0,
      recoverMs: 0,
      intervalMs: 60_000,
    },
    0,
  );
}

it('persists inbox events and retries in order without announcing recovery before an alert', async () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    sqlite.exec(
      "INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Test','webhook','sealed','2026-01-01')",
    );
    const store = createCapacityStore(sqlite);
    registerSeries(store, 's', 'host', 'Server');
    configureAlert(store, 's');
    store.observe('s', { observedAt: 60_000, receivedAt: 60_000, used: 95, total: 100 });
    store.observe('s', { observedAt: 120_000, receivedAt: 120_000, used: 50, total: 100 });
    expect(
      createInbox(sqlite)
        .list(10)
        .items.map((item) => item.kind),
    ).toEqual(['capacity-normal', 'capacity-critical']);
    let now = 120_000;
    const events: { event: string; id: string }[] = [];
    let fail = true;
    const worker = createCapacityDeliveryWorker(
      sqlite,
      (_channel, event) => {
        events.push({ event: event.event, id: event.capacity.eventId });
        return outcome(fail);
      },
      () => now,
    );
    await worker.tick();
    expect(events.map((e) => e.event)).toEqual(['capacity-critical']);
    fail = false;
    now += 60_000;
    await worker.tick();
    await worker.tick();
    expect(events.map((e) => e.event)).toEqual([
      'capacity-critical',
      'capacity-critical',
      'capacity-normal',
    ]);
    expect(events[0]!.id).toBe(events[1]!.id);
    await worker.tick();
    expect(events).toHaveLength(3);
    await worker.stop();
  } finally {
    database.close();
  }
});

it('bounds concurrent deliveries while independent incidents make progress', async () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    sqlite.exec(
      "INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Test','webhook','sealed','2026-01-01')",
    );
    const store = createCapacityStore(sqlite);
    for (let i = 0; i < 10; i++) {
      const id = `series-${i}`;
      registerSeries(store, id, id, id);
      configureAlert(store, id);
      store.observe(id, { observedAt: 60_000, receivedAt: 60_000, used: 95, total: 100 });
    }
    const releases: (() => void)[] = [];
    let started = 0;
    let active = 0;
    let maximum = 0;
    const worker = createCapacityDeliveryWorker(
      sqlite,
      async () => {
        started++;
        active++;
        maximum = Math.max(maximum, active);
        await holdFirstEight(started, releases);
        active--;
        return 'delivered';
      },
      () => 120_000,
    );
    const done = worker.tick();
    expect(started).toBe(8);
    for (const release of releases) release();
    await done;
    expect(started).toBe(10);
    expect(maximum).toBe(8);
    await worker.stop();
  } finally {
    database.close();
  }
});

it('does not let blocked later transitions starve an unrelated incident', async () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    sqlite.exec(
      "INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Test','webhook','sealed','2026-01-01')",
    );
    const store = createCapacityStore(sqlite);
    for (const id of ['blocked', 'independent']) {
      registerSeries(store, id, id, id);
      sqlite
        .prepare(
          "INSERT INTO capacity_incidents(id,series_id,rule_revision,severity,started_at) VALUES(?,?,1,'critical',0)",
        )
        .run(`incident-${id}`, id);
    }
    const transition = sqlite.prepare(
      "INSERT INTO capacity_transitions(id,incident_id,severity,observed_at,value,threshold,previous_severity) VALUES(?,?,'critical',?,95,90,'attention')",
    );
    const delivery = sqlite.prepare(
      'INSERT INTO capacity_deliveries(transition_id,channel_id,next_attempt_at) VALUES(?,1,?)',
    );
    for (let i = 0; i < 101; i++) {
      const id = `transition-${i}`;
      transition.run(id, 'incident-blocked', i);
      delivery.run(id, nextRetry(i));
    }
    transition.run('independent-transition', 'incident-independent', 102);
    delivery.run('independent-transition', 0);
    const sent: string[] = [];
    const worker = createCapacityDeliveryWorker(
      sqlite,
      (_channel, event) => {
        sent.push(event.capacity.incidentId);
        return Promise.resolve('delivered');
      },
      () => 1_000,
    );
    await worker.tick();
    expect(sent).toEqual(['incident-independent']);
    await worker.stop();
  } finally {
    database.close();
  }
});

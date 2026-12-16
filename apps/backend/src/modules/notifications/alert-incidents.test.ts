import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createAlertControlsStore } from './controls/alert-controls-store.js';

it('pages and filters open, acknowledged and resolved incidents without changing their state', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec(`INSERT INTO monitors(id,name) VALUES(1,'Synthetic monitor'),(2,'Synthetic probe');
      INSERT INTO service_incidents(id,service_id,started_at,ended_at,reason,origin) VALUES
        (1,1,100,200,'no-response','automatic'),(2,1,300,NULL,'manual','manual'),(3,2,400,NULL,'no-response','automatic');`);
    const controls = createAlertControlsStore(db);
    controls.acknowledge(2, { actor: 'user:synthetic', ipAddress: '127.0.0.1' }, 350);
    expect(controls.listIncidents('open', 20).items).toMatchObject([
      { id: 3, monitorName: 'Synthetic probe', acknowledgement: null },
    ]);
    expect(controls.listIncidents('acknowledged', 20).items).toMatchObject([
      {
        id: 2,
        origin: 'manual',
        endedAt: null,
        acknowledgement: { actor: 'user:synthetic', acknowledgedAt: 350 },
      },
    ]);
    expect(controls.listIncidents('resolved', 20).items).toMatchObject([{ id: 1, endedAt: 200 }]);
    const first = controls.listIncidents('all', 2);
    expect(first.items.map((item) => item.id)).toEqual([3, 2]);
    expect(first.nextBefore).toBe(2);
    expect(
      controls.listIncidents('all', 2, first.nextBefore!).items.map((item) => item.id),
    ).toEqual([1]);
    expect(db.prepare('SELECT ended_at FROM service_incidents WHERE id=2').get()).toEqual({
      ended_at: null,
    });
  } finally {
    database.close();
  }
});

it('lists measurement incidents by state without confusing their IDs with service incidents', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec(`INSERT INTO measurement_incidents(id,started_at,ended_at,reason,failing,measured,monitors,source_id) VALUES
      (1,100,NULL,'no-response',4,5,'[]',NULL),(2,200,NULL,'agent-silent',2,2,'[]','removed-source'),(3,300,400,'no-response',4,4,'[]',NULL);`);
    const store = createAlertControlsStore(db);
    store.acknowledgeMeasurement(2, { actor: 'user:synthetic', ipAddress: '127.0.0.1' }, 250);
    expect(store.listMeasurementIncidents('open', 20).items).toMatchObject([
      { id: 1, source: 'local', acknowledgement: null },
    ]);
    expect(store.listMeasurementIncidents('acknowledged', 20).items).toMatchObject([
      { id: 2, source: 'remote', sourceName: null, endedAt: null },
    ]);
    expect(store.listMeasurementIncidents('resolved', 20).items).toMatchObject([{ id: 3 }]);
    const first = store.listMeasurementIncidents('all', 2);
    expect(first.items.map((item) => item.id)).toEqual([3, 2]);
    expect(
      store.listMeasurementIncidents('all', 2, first.nextBefore!).items.map((item) => item.id),
    ).toEqual([1]);
    expect(db.prepare('SELECT ended_at FROM measurement_incidents WHERE id=2').get()).toEqual({
      ended_at: null,
    });
  } finally {
    database.close();
  }
});

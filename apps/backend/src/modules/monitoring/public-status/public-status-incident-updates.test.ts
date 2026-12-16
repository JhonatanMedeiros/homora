import { afterEach, expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createIncidentUpdateStore } from '../incidents/incident-updates.js';
import { createObservationStore } from '../observations.js';
import { createRollupStore } from '../rollup.js';
import { type IncidentAudit } from '../incidents/incident-update-rows.js';
import { createPublicStatus } from './public-status.js';

const MIN = 60_000;
const audit: IncidentAudit = () => {};
let closeDatabase: (() => void) | undefined;
afterEach(() => {
  closeDatabase?.();
  closeDatabase = undefined;
});

/** A public monitor with a private note on a reported incident, and a private monitor. */
function setup(now: number) {
  const database = createDatabase(':memory:');
  closeDatabase = database.close;
  const db = getSqliteHandle(database.db);
  db.exec(`INSERT INTO monitors(id,name,is_public) VALUES (1,'NAS',1),(2,'Router',0);
    INSERT INTO services(id,url,category,description) VALUES (1,'https://nas.example.test','Storage','');`);
  const updates = createIncidentUpdateStore(db);
  const page = createPublicStatus(db, createObservationStore(db, createRollupStore(db)));
  const { incident } = updates.report(
    1,
    { phase: 'investigating', message: 'internal: check the UPS', isPublic: false },
    'user:u1',
    audit,
    now - MIN,
  );
  // An automatic incident of the public monitor and a reported one of the private monitor.
  db.prepare(
    "INSERT INTO service_incidents(service_id,started_at,reason,http_status) VALUES(1,?,'error-status',502)",
  ).run(now - 2 * MIN);
  updates.report(
    2,
    { phase: 'investigating', message: 'ISP is down', isPublic: true },
    'user:u1',
    audit,
    now - MIN,
  );
  return { updates, page, incidentId: incident.id };
}

it('hides a reported incident until it has a public update', () => {
  const now = Date.now();
  const { page } = setup(now);
  expect(page.preview(now).incidents).toEqual([
    {
      name: 'NAS',
      startedAt: new Date(now - 2 * MIN).toISOString(),
      endedAt: null,
      reported: false,
      updates: [],
    },
  ]);
});

it('publishes only public updates, without authors, reasons or private monitors', () => {
  const now = Date.now();
  const { updates, page, incidentId } = setup(now);
  updates.add(
    1,
    incidentId,
    { phase: 'identified', message: 'Power cut in the building', isPublic: true },
    'user:u1',
    audit,
    now,
  );
  const status = page.preview(now);
  expect(status.incidents[0]).toEqual({
    name: 'NAS',
    startedAt: new Date(now - MIN).toISOString(),
    endedAt: null,
    reported: true,
    updates: [
      {
        phase: 'identified',
        message: 'Power cut in the building',
        at: new Date(now).toISOString(),
        editedAt: null,
      },
    ],
  });
  const body = JSON.stringify(status);
  for (const secret of ['internal: check the UPS', 'user:u1', 'error-status', '502', 'Router'])
    expect(body).not.toContain(secret);
});

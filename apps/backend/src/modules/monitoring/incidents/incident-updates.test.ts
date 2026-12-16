import { afterEach, expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { Service } from '@homora/shared';
import { createIncidentStore } from './incidents.js';
import {
  createIncidentUpdateStore,
  IncidentUpdateError,
  incidentMessageSchema,
} from '../incident-updates.js';
import { createObservationStore } from '../observations.js';
import { createRollupStore } from '../rollup.js';
import type { ServiceStatus } from '../monitor.js';

const MIN = 60_000;
const t0 = Date.parse('2026-11-30T12:00:00.000Z');
const service = {
  id: 1,
  name: 'NAS',
  url: 'https://nas.example.test',
  category: 'Storage',
  description: '',
  icon: '',
  position: 0,
  allowPrivate: false,
  checkType: 'http',
  checkInterval: 60,
} as Service;
const state = (status: 'available' | 'unavailable', minute: number): ServiceStatus => ({
  status,
  lastAttempt: new Date(t0 + minute * MIN).toISOString(),
  reason: status === 'available' ? 'responding' : 'no-response',
  httpStatus: null,
  latencyMs: status === 'available' ? 30 : null,
});

let closeDatabase: (() => void) | undefined;
afterEach(() => {
  closeDatabase?.();
  closeDatabase = undefined;
});

function setup() {
  const database = createDatabase(':memory:');
  closeDatabase = database.close;
  const db = getSqliteHandle(database.db);
  db.exec(`INSERT INTO monitors(id,name,is_public) VALUES (1,'NAS',1),(2,'Router',0);
    INSERT INTO services(id,url,category,description) VALUES (1,'https://nas.example.test','Storage','');`);
  const audited: { action: string; detail: string }[] = [];
  const audit = (entry: { action: string; detail: string }) => void audited.push(entry);
  return {
    db,
    audited,
    audit,
    updates: createIncidentUpdateStore(db),
    incidents: createIncidentStore(db),
  };
}
const report = { phase: 'investigating' as const, message: 'ISP is down', isPublic: true };

it('opens a manual incident with its report, one at a time per monitor, and audits it', () => {
  const { updates, audited, audit } = setup();
  const { incident, update } = updates.report(1, report, 'user:u1', audit, t0);
  expect(incident).toMatchObject({
    serviceId: 1,
    startedAt: t0,
    endedAt: null,
    reason: 'manual',
    httpStatus: null,
    failedChecks: 0,
    origin: 'manual',
  });
  expect(update).toMatchObject({
    phase: 'investigating',
    message: 'ISP is down',
    isPublic: true,
    author: { kind: 'user' },
    createdAt: t0,
    editedAt: null,
    deletable: false,
  });
  expect(audited).toEqual([
    { action: 'incident-report', detail: `1:${incident.id}:investigating` },
  ]);
  expect(() => updates.report(1, report, 'user:u1', audit, t0 + 1)).toThrow(
    new IncidentUpdateError('manual-incident-open'),
  );
  // Another monitor is independent.
  expect(updates.report(2, report, 'user:u1', audit, t0).incident.serviceId).toBe(2);
  expect(() => updates.report(99, report, 'user:u1', audit)).toThrow(
    new IncidentUpdateError('service-not-found'),
  );
  expect(() =>
    updates.report(1, { ...report, phase: 'resolved' as never }, 'user:u1', audit),
  ).toThrow(new IncidentUpdateError('report-cannot-resolve'));
});

it('closes a manual incident only with a resolved update, and keeps notes on closed ones', () => {
  const { updates, audit } = setup();
  const { incident } = updates.report(1, report, 'user:u1', audit, t0);
  const monitoring = updates.add(
    1,
    incident.id,
    { phase: 'monitoring', message: 'Back, watching', isPublic: false },
    'user:u1',
    audit,
    t0 + MIN,
  );
  expect(monitoring.resolved).toBe(false);
  expect(monitoring.incident.endedAt).toBeNull();
  const resolved = updates.add(
    1,
    incident.id,
    { phase: 'resolved', message: 'Fixed', isPublic: true },
    'user:u1',
    audit,
    t0 + 2 * MIN,
  );
  expect(resolved.resolved).toBe(true);
  expect(resolved.incident.endedAt).toBe(t0 + 2 * MIN);
  // A follow-up note never reopens it, and a later resolved note does not move its end.
  const note = updates.add(
    1,
    incident.id,
    { phase: 'resolved', message: 'Root cause: modem', isPublic: false },
    'user:u1',
    audit,
    t0 + 3 * MIN,
  );
  expect(note.resolved).toBe(false);
  expect(note.incident.endedAt).toBe(t0 + 2 * MIN);
  // A new problem is a new incident.
  expect(updates.report(1, report, 'user:u1', audit, t0 + 4 * MIN).incident.id).not.toBe(
    incident.id,
  );
  expect(updates.list(1, incident.id)?.map((u) => [u.phase, u.deletable])).toEqual([
    ['investigating', false],
    ['monitoring', true],
    ['resolved', false],
    ['resolved', true],
  ]);
});

it('treats a resolved update on a measured incident as a note while the monitor still fails', () => {
  const { db, updates, incidents, audit } = setup();
  incidents.observe([service], { 1: state('unavailable', 0) });
  const open = incidents.open()[1];
  expect(open.origin).toBe('automatic');
  const { resolved, incident } = updates.add(
    1,
    open.id,
    { phase: 'resolved', message: 'Restarted it', isPublic: false },
    'user:u1',
    audit,
    t0 + MIN,
  );
  expect(resolved).toBe(false);
  expect(incident.endedAt).toBeNull();
  incidents.observe([service], { 1: state('unavailable', 2) });
  expect(incidents.open()[1].id).toBe(open.id);
  // Only the checks close it.
  incidents.observe([service], { 1: state('available', 3) });
  expect(incidents.open()[1]).toBeUndefined();
  expect(
    db.prepare('SELECT ended_at AS endedAt FROM service_incidents WHERE id=?').get(open.id),
  ).toEqual({ endedAt: t0 + 3 * MIN });
});

it('keeps the monitor away from manual incidents: both may be open, and only checks close the measured one', () => {
  const { db, updates, incidents, audit } = setup();
  const manual = updates.report(1, report, 'user:u1', audit, t0).incident;
  // A restarted monitor must not resume the manual incident as its own streak.
  const restarted = createIncidentStore(db);
  restarted.observe([service], { 1: state('available', 1) });
  expect(updates.findIncident(1, manual.id)?.endedAt).toBeNull();
  restarted.observe([service], { 1: state('unavailable', 2) });
  const measured = restarted.open()[1];
  expect(measured).toMatchObject({ origin: 'automatic', reason: 'no-response' });
  expect(measured.id).not.toBe(manual.id);
  restarted.observe([service], { 1: state('available', 3) });
  expect(restarted.open()[1]).toBeUndefined();
  expect(updates.findIncident(1, manual.id)?.endedAt).toBeNull();
  // Both appear in the service's list.
  expect(restarted.list(1).incidents.map((i) => i.origin)).toEqual(['automatic', 'manual']);
  expect(restarted.list(1, 20, undefined, true).incidents.map((i) => i.origin)).toEqual([
    'automatic',
  ]);
  // The history rebuild still runs when only reported incidents exist.
  expect(incidents.rebuildFromHistory([])).toBe(0);
});

it('counts manual incidents in the banner numbers but never in availability', () => {
  const { db, updates, incidents, audit } = setup();
  const rollup = createRollupStore(db);
  const observations = createObservationStore(db, rollup);
  const now = Date.now();
  const uptimeBefore = observations.uptime('30d', now);
  const before = incidents.overview(() => observations.uptime('30d'), now);
  expect(before.incidents7d).toBe(0);
  const { incident } = updates.report(1, report, 'user:u1', audit, now - 10 * MIN);
  updates.add(
    1,
    incident.id,
    { phase: 'resolved', message: 'ok', isPublic: false },
    'user:u1',
    audit,
    now - 5 * MIN,
  );
  incidents.invalidateOverview();
  const after = incidents.overview(() => observations.uptime('30d'), now);
  expect(after).toMatchObject({ incidents7d: 1, mttrMs: 5 * MIN });
  expect(after.sla).toEqual(before.sla);
  expect(after.open).toEqual({});
  expect(observations.uptime('30d', now)).toEqual(uptimeBefore);
  expect(db.prepare('SELECT COUNT(*) AS n FROM service_observation_history').get()).toEqual({
    n: 0,
  });
});

it('edits text and visibility, deletes only notes, and audits both', () => {
  const { updates, audited, audit } = setup();
  const { incident, update: first } = updates.report(1, report, 'user:u1', audit, t0);
  const { update: note } = updates.add(
    1,
    incident.id,
    { phase: 'identified', message: 'Modem', isPublic: false },
    'user:u1',
    audit,
    t0 + MIN,
  );
  const edited = updates.edit(1, incident.id, first.id, { isPublic: false }, audit, t0 + 2 * MIN);
  expect(edited).toMatchObject({
    isPublic: false,
    phase: 'investigating',
    editedAt: t0 + 2 * MIN,
  });
  expect(updates.edit(1, incident.id, first.id, { isPublic: false }, audit)).toEqual(edited);
  expect(() => updates.remove(1, incident.id, first.id, audit)).toThrow(
    new IncidentUpdateError('update-not-deletable'),
  );
  updates.remove(1, incident.id, note.id, audit);
  expect(updates.list(1, incident.id)?.map((u) => u.id)).toEqual([first.id]);
  expect(() => updates.remove(1, incident.id, note.id, audit)).toThrow(
    new IncidentUpdateError('update-not-found'),
  );
  expect(() => updates.edit(2, incident.id, first.id, { isPublic: true }, audit)).toThrow(
    new IncidentUpdateError('incident-not-found'),
  );
  expect(audited.map((entry) => entry.action)).toEqual([
    'incident-report',
    'incident-update',
    'incident-update-edit',
    'incident-update-delete',
  ]);
  // Audit details never carry the message.
  expect(JSON.stringify(audited)).not.toContain('Modem');
});

it('limits updates per incident and validates messages as plain text', () => {
  const { db, updates, audit } = setup();
  const { incident } = updates.report(1, report, 'user:u1', audit, t0);
  const insert = db.prepare(
    "INSERT INTO incident_updates(incident_id,phase,message,author,created_at) VALUES(?,'monitoring','x','user:u1',?)",
  );
  for (let i = 1; i < 100; i++) insert.run(incident.id, t0 + i);
  expect(() =>
    updates.add(
      1,
      incident.id,
      { phase: 'monitoring', message: 'one more', isPublic: false },
      'user:u1',
      audit,
    ),
  ).toThrow(new IncidentUpdateError('too-many-updates'));
  expect(incidentMessageSchema.parse('  line one\r\nline two\t ')).toBe('line one\nline two');
  for (const bad of ['', '   ', 'x'.repeat(1001), 'bell\u0007', 'escape\u001B[31m'])
    expect(incidentMessageSchema.safeParse(bad).success).toBe(false);
  expect(incidentMessageSchema.safeParse('x'.repeat(1000)).success).toBe(true);
});

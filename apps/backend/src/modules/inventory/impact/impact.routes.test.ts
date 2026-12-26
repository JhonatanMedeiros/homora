/**
 * The failure impact report through the API: simulated outages written as the monitor writes
 * them, joined by records a person would make. No network is touched.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImpactCause, ImpactNode, ImpactReport } from '@homora/contracts';
import { IMPACT_LIMITS } from '@homora/shared';
import { inventoryApp, type InventoryApp } from '../../../test-support/inventory-app.js';
import { createObservationStore, monitoringTargets } from '../../monitoring/index.js';
import { writeProfile } from '../devices/index.js';

const MINUTE = 60_000;

let lab: InventoryApp;
let observations: ReturnType<typeof createObservationStore>;
let now: number;
beforeEach(async () => {
  lab = await inventoryApp(':memory:');
  await lab.app.ready();
  observations = createObservationStore(lab.sqlite);
  now = Date.now();
});
afterEach(() => lab.close());

const ago = (minutes: number) => now - minutes * MINUTE;
const run = (sql: string, ...values: (string | number | null)[]) =>
  Number(lab.sqlite.prepare(sql).run(...values).lastInsertRowid);

const probe = (name: string, url: string, reference = false) =>
  run(
    'INSERT INTO monitors(name,check_type,check_url,connectivity_reference) VALUES (?,?,?,?)',
    name,
    'http',
    url,
    reference ? 1 : 0,
  );
const publicService = (name: string) =>
  lab.service(name, `https://${name.toLowerCase()}.example.com`);
const localService = (name: string, octet = 20) => lab.service(name, `http://192.168.77.${octet}`);

type Reading = 'up' | 'down' | 'held';
const reading = (kind: Reading, at: number) => ({
  status:
    kind === 'up'
      ? ('available' as const)
      : kind === 'down'
        ? ('unavailable' as const)
        : ('unknown' as const),
  lastAttempt: new Date(at).toISOString(),
  reason:
    kind === 'up'
      ? ('responding' as const)
      : kind === 'down'
        ? ('no-response' as const)
        : ('connectivity-lost' as const),
  httpStatus: null,
  latencyMs: null,
});

/** What the monitor would have stored at one moment. Call in the order it happened. */
function observe(minutes: number, readings: [number, Reading][]) {
  const byId = new Map(readings);
  const targets = monitoringTargets(lab.sqlite);
  observations.publish(
    targets,
    Object.fromEntries(
      targets.flatMap((target) => {
        const kind = byId.get(target.id);
        if (kind) latest.set(target.id, reading(kind, ago(minutes)));
        const state = latest.get(target.id);
        return state ? [[target.id, state]] : [];
      }),
    ),
  );
}
let latest = new Map<number, ReturnType<typeof reading>>();
beforeEach(() => {
  latest = new Map();
});

const incident = (monitorId: number, started: number, ended: number | null = null) =>
  run(
    'INSERT INTO service_incidents(service_id,started_at,ended_at,reason) VALUES (?,?,?,?)',
    monitorId,
    ago(started),
    ended === null ? null : ago(ended),
    'no-response',
  );

const dependency = (service: number, on: number, created = 1000) =>
  run(
    'INSERT INTO service_dependencies(service_id,depends_on_id,created_at) VALUES (?,?,?)',
    service,
    on,
    ago(created),
  );

async function equipment(name: string) {
  const { uid } = await lab.asset(name);
  const { id } = lab.sqlite.prepare('SELECT id FROM inventory_assets WHERE uid=?').get(uid) as {
    id: number;
  };
  return { uid, id, key: `equipment:${uid}` };
}
const link = (asset: { id: number }, monitor: number, primary = false, since = 1000) =>
  run(
    `INSERT INTO inventory_monitor_links(asset_id,monitor_id,is_primary,linked_at,primary_since)
     VALUES (?,?,?,?,?)`,
    asset.id,
    monitor,
    primary ? 1 : 0,
    ago(since),
    primary ? ago(since) : null,
  );
/** A link as an older version stored it, with no date. */
const undatedLink = (asset: { id: number }, monitor: number, primary = false) =>
  run(
    'INSERT INTO inventory_monitor_links(asset_id,monitor_id,is_primary) VALUES (?,?,?)',
    asset.id,
    monitor,
    primary ? 1 : 0,
  );
const runsOn = (child: { id: number }, host: { id: number }, since = 1000) =>
  run(
    "INSERT INTO inventory_devices(asset_id,origin,host_id,created_at,updated_at) VALUES (?,'equipment',?,?,?)",
    child.id,
    host.id,
    ago(since),
    ago(since),
  );

const impact = (incidentId?: number) =>
  lab.send<ImpactReport>(
    'GET',
    `/api/inventory/impact${incidentId ? `?incident=${incidentId}` : ''}`,
  );
const key = (monitorId: number) => `monitor:${monitorId}`;
const nodeOf = (report: ImpactReport, nodeKey: string): ImpactNode =>
  report.nodes.find((node) => node.key === nodeKey)!;
const affected = (cause: ImpactCause) => cause.affected.map((item) => item.key).sort();
const codes = (items: { code: string; key: string | null }[]) => items.map((item) => item.code);
const stored = () =>
  JSON.stringify(
    ['service_incidents', 'service_observations', 'service_observation_history', 'monitors'].map(
      (table) => lab.sqlite.prepare(`SELECT * FROM ${table}`).all(),
    ),
  );

describe('internet outage', () => {
  it('names the lost connection from the references, with the held checks it covers', async () => {
    const reference = probe('Outside', 'https://reference.example.com', true);
    const gateway = probe('Gateway', 'http://192.168.77.1', true);
    const mail = publicService('Mail');
    const site = publicService('Site');
    const nas = localService('Files');
    observe(10, [
      [reference, 'up'],
      [gateway, 'up'],
      [mail, 'up'],
      [site, 'up'],
      [nas, 'up'],
    ]);
    observe(5, [
      [reference, 'down'],
      [gateway, 'up'],
      [mail, 'held'],
      [site, 'held'],
      [nas, 'up'],
    ]);
    observe(1, [
      [reference, 'down'],
      [gateway, 'up'],
      [mail, 'held'],
      [site, 'held'],
      [nas, 'up'],
    ]);
    incident(reference, 5);
    const before = stored();

    const report = await impact();

    // The two held checks are affected, not known to be down.
    expect(report).toMatchObject({ failing: 3, unconfirmed: 2 });
    expect(report.causes).toHaveLength(1);
    const [cause] = report.causes;
    expect(cause).toMatchObject({
      kind: 'internet',
      confidence: 'inferred',
      strength: 'probable',
      contrary: [],
      unknown: [],
    });
    expect(cause!.supporting).toEqual([
      { code: 'reference-failed', key: key(reference), count: null },
      { code: 'checks-held', key: null, count: 2 },
    ]);
    expect(affected(cause!)).toEqual([key(mail), key(site)]);
    expect(cause!.affected[0]!.path).toEqual([{ relation: 'reached-through', key: 'internet' }]);
    expect(nodeOf(report, key(mail))).toEqual({
      key: key(mail),
      type: 'service',
      name: 'Mail',
      state: 'held',
      serviceId: mail,
      assetUid: null,
    });
    // The reference's own incident is evidence, not something left unexplained.
    expect(report.unexplained).toEqual([]);
    expect(JSON.stringify(report)).not.toMatch(/example\.com|192\.168/u);
    // Reading the report changes no alert, incident or state.
    await impact();
    expect(stored()).toBe(before);
  });

  it('keeps the evidence against it when another reference and another target answered', async () => {
    const first = probe('First', 'https://one.example.com', true);
    const second = probe('Second', 'https://two.example.com', true);
    const mail = publicService('Mail');
    const site = publicService('Site');
    observe(5, [
      [first, 'down'],
      [second, 'up'],
      [mail, 'down'],
      [site, 'up'],
    ]);
    observe(1, [
      [first, 'down'],
      [second, 'up'],
      [mail, 'down'],
      [site, 'up'],
    ]);
    incident(mail, 5);

    const [cause] = (await impact()).causes;
    expect(cause).toMatchObject({ kind: 'internet', strength: 'possible' });
    expect(cause!.contrary).toEqual([
      { code: 'reference-answered', key: key(second), count: null },
      { code: 'neighbor-answered', key: key(site), count: null },
    ]);
  });

  it('stops calling it probable once the reference answers again', async () => {
    const reference = probe('Outside', 'https://reference.example.com', true);
    const mail = publicService('Mail');
    observe(30, [
      [reference, 'down'],
      [mail, 'down'],
    ]);
    observe(1, [
      [reference, 'up'],
      [mail, 'down'],
    ]);
    incident(mail, 30);
    incident(reference, 30, 2);

    const [cause] = (await impact()).causes;
    expect(cause).toMatchObject({ kind: 'internet', strength: 'possible' });
    expect(cause!.contrary).toEqual([
      { code: 'reference-recovered', key: key(reference), count: null },
    ]);
  });

  it('claims nothing about the connection without a reference', async () => {
    const mail = publicService('Mail');
    const site = publicService('Site');
    observe(5, [
      [mail, 'down'],
      [site, 'down'],
    ]);
    observe(1, [
      [mail, 'down'],
      [site, 'down'],
    ]);
    incident(mail, 5);
    incident(site, 5);

    const report = await impact();
    expect(report.causes).toEqual([]);
    expect(report.unexplained.map((item) => item.key).sort()).toEqual([key(mail), key(site)]);
    expect(report.gaps).toContain('no-references');
    expect(report.gaps).toContain('unrecorded-relations');
  });
});

/** A server with an indicator, a virtual machine on it and two services on that. */
async function isolatedHost() {
  const indicator = probe('Host ping', 'http://192.168.77.2');
  const server = await equipment('Server');
  const virtual = await equipment('Virtual machine');
  const app = localService('App', 30);
  const wiki = localService('Wiki', 31);
  const other = localService('Elsewhere', 40);
  link(server, indicator, true);
  runsOn(virtual, server);
  link(virtual, app);
  link(virtual, wiki);
  return { indicator, server, virtual, app, wiki, other };
}

describe('an isolated host', () => {
  it('points at the host whose indicator failed and shows the way to it', async () => {
    const { indicator, server, virtual, app, wiki, other } = await isolatedHost();
    observe(5, [
      [indicator, 'down'],
      [app, 'down'],
      [wiki, 'down'],
      [other, 'up'],
    ]);
    observe(1, [
      [indicator, 'down'],
      [app, 'down'],
      [wiki, 'down'],
      [other, 'up'],
    ]);
    for (const id of [indicator, app, wiki]) incident(id, 5);

    const report = await impact();
    expect(report.causes).toHaveLength(1);
    const [cause] = report.causes;
    expect(cause).toMatchObject({ kind: 'equipment', key: server.key, strength: 'probable' });
    expect(cause!.supporting).toEqual([
      { code: 'indicator-failed', key: key(indicator), count: null },
    ]);
    expect(affected(cause!)).toEqual([key(app), key(wiki)]);
    expect(cause!.affected[0]!.path).toEqual([
      { relation: 'linked-to', key: virtual.key },
      { relation: 'runs-on', key: server.key },
    ]);
    expect(nodeOf(report, server.key)).toMatchObject({
      type: 'equipment',
      name: 'Server',
      state: 'down',
      assetUid: server.uid,
    });
    expect(report.unexplained).toEqual([]);
  });

  it('only suspects shared equipment when its indicator kept answering', async () => {
    const { indicator, virtual, app, wiki } = await isolatedHost();
    observe(5, [
      [indicator, 'up'],
      [app, 'down'],
      [wiki, 'down'],
    ]);
    observe(1, [
      [indicator, 'up'],
      [app, 'down'],
      [wiki, 'down'],
    ]);
    incident(app, 5);
    incident(wiki, 4);

    const [cause] = (await impact()).causes;
    expect(cause).toMatchObject({ kind: 'equipment', key: virtual.key, strength: 'possible' });
    expect(cause!.supporting).toEqual([{ code: 'failed-together', key: null, count: 2 }]);
    // The virtual machine has no indicator of its own.
    expect(codes(cause!.unknown)).toEqual(['indicator-missing']);
  });

  it('keeps failures that started far apart as independent', async () => {
    const { app, wiki } = await isolatedHost();
    observe(1, [
      [app, 'down'],
      [wiki, 'down'],
    ]);
    incident(app, 300);
    incident(wiki, 3);

    const report = await impact();
    expect(report.causes).toEqual([]);
    expect(report.unexplained.map((item) => item.key).sort()).toEqual([key(app), key(wiki)]);
    expect(report.unexplained[0]!.host[0]).toMatchObject({ relation: 'linked-to' });
  });
});

describe('dependencies', () => {
  it('names the furthest failing dependency and never a later one', async () => {
    const app = localService('App', 30);
    const api = localService('Api', 31);
    const database = localService('Database', 32);
    const later = localService('Later', 33);
    dependency(app, api);
    dependency(api, database);
    dependency(app, later);
    observe(1, [
      [app, 'down'],
      [api, 'down'],
      [database, 'down'],
      [later, 'down'],
    ]);
    incident(database, 22);
    incident(api, 20);
    incident(app, 20);
    // Began well after what rests on it was already failing.
    incident(later, 1);

    const report = await impact();
    expect(report.causes).toHaveLength(1);
    const [cause] = report.causes;
    expect(cause).toMatchObject({ kind: 'dependency', key: key(database), strength: 'probable' });
    expect(affected(cause!)).toEqual([key(app), key(api)]);
    expect(cause!.affected.find((item) => item.key === key(app))!.path).toEqual([
      { relation: 'depends-on', key: key(api) },
      { relation: 'depends-on', key: key(database) },
    ]);
    expect(report.unexplained.map((item) => item.key)).toEqual([key(later)]);
  });

  it('ends a loop of records and says the direction is unknown', async () => {
    const one = localService('One', 30);
    const two = localService('Two', 31);
    const three = localService('Three', 32);
    dependency(one, two);
    dependency(two, three);
    dependency(three, one);
    observe(1, [
      [one, 'down'],
      [two, 'down'],
      [three, 'down'],
    ]);
    for (const id of [one, two, three]) incident(id, 5);

    const report = await impact();
    expect(report.causes).toHaveLength(1);
    const [cause] = report.causes;
    expect(cause).toMatchObject({ key: key(one), strength: 'possible' });
    expect(codes(cause!.unknown)).toEqual(['loop']);
    expect(affected(cause!)).toEqual([key(two), key(three)]);
  });
});

describe('a source that is out of date', () => {
  it('does not weigh a reference that has not been read lately', async () => {
    const reference = probe('Outside', 'https://reference.example.com', true);
    const mail = publicService('Mail');
    observe(60, [[reference, 'down']]);
    observe(1, [[mail, 'down']]);
    incident(mail, 5);

    const report = await impact();
    expect(report.causes).toEqual([]);
    expect(report.gaps).toContain('stale-references');
  });

  it('does not take a stale indicator as proof the equipment is down', async () => {
    const indicator = probe('Host ping', 'http://192.168.77.2');
    const server = await equipment('Server');
    const app = localService('App', 30);
    const wiki = localService('Wiki', 31);
    link(server, indicator, true);
    link(server, app);
    link(server, wiki);
    observe(60, [[indicator, 'down']]);
    observe(1, [
      [app, 'down'],
      [wiki, 'down'],
    ]);
    incident(indicator, 60);
    incident(app, 5);
    incident(wiki, 5);

    const report = await impact();
    // The indicator's incident is still open, but nobody read it lately.
    expect(report).toMatchObject({ failing: 3, unconfirmed: 1 });
    const [cause] = report.causes;
    expect(cause).toMatchObject({ key: server.key, strength: 'possible' });
    expect(codes(cause!.unknown)).toEqual(['indicator-stale']);
    expect(report.gaps).toContain('stale-failures');
    expect(nodeOf(report, server.key).state).toBe('unknown');
  });
});

describe('when Homora cannot measure', () => {
  it('says failures are held back instead of staying silent', async () => {
    run(
      'INSERT INTO measurement_incidents(started_at,reason,failing,measured) VALUES (?,?,?,?)',
      ago(3),
      'no-response',
      6,
      6,
    );

    const report = await impact();
    expect(report).toMatchObject({ failing: 0, causes: [] });
    expect(report.gaps).toContain('measurement-held');
  });
});

describe('one incident', () => {
  it('uses only what held then', async () => {
    const indicator = probe('Host ping', 'http://192.168.77.2');
    const server = await equipment('Server');
    const app = localService('App', 30);
    const database = localService('Database', 32);
    link(server, indicator, true);
    link(server, app);
    // Recorded after the incident began: it does not show what held then.
    dependency(app, database, 10);
    observe(120, [
      [indicator, 'down'],
      [app, 'down'],
      [database, 'down'],
    ]);
    observe(1, [
      [indicator, 'up'],
      [app, 'up'],
      [database, 'up'],
    ]);
    incident(indicator, 120, 100);
    incident(database, 120, 100);
    const id = incident(app, 119, 100);

    const report = await impact(id);
    expect(report.incidentId).toBe(id);
    expect(report.causes).toHaveLength(1);
    const [cause] = report.causes;
    expect(cause).toMatchObject({ kind: 'equipment', key: server.key, strength: 'probable' });
    expect(affected(cause!)).toEqual([key(app)]);
    expect(report.unrelated).toBe(1);
    expect(report.gaps).toContain('current-records');
    // What is over is not reported as failing now.
    expect((await impact()).failing).toBe(0);
  });

  it('does not take a link with no date for one that held during a past incident', async () => {
    const indicator = probe('Host ping', 'http://192.168.77.2');
    const server = await equipment('Server');
    const app = localService('App', 30);
    undatedLink(server, indicator, true);
    undatedLink(server, app);
    for (const minutes of [120, 5, 1])
      observe(minutes, [
        [indicator, 'down'],
        [app, 'down'],
      ]);
    incident(indicator, 120, 100);
    const past = incident(app, 119, 100);
    incident(indicator, 5);
    incident(app, 5);

    const report = await impact(past);
    expect(report.causes).toEqual([]);
    expect(report.unexplained.map((item) => item.key)).toEqual([key(app)]);
    // What is failing now still reads the records as they are.
    expect((await impact()).causes[0]).toMatchObject({ key: server.key, strength: 'possible' });
  });

  it('includes the checks held around it and leaves unrelated causes out', async () => {
    const reference = probe('Outside', 'https://reference.example.com', true);
    const mail = publicService('Mail');
    const site = publicService('Site');
    const app = localService('App', 30);
    const api = localService('Api', 31);
    dependency(app, api);
    observe(5, [
      [reference, 'down'],
      [mail, 'down'],
      [site, 'held'],
      [app, 'down'],
      [api, 'down'],
    ]);
    observe(1, [
      [reference, 'down'],
      [mail, 'down'],
      [site, 'held'],
      [app, 'down'],
      [api, 'down'],
    ]);
    const id = incident(mail, 5);
    incident(app, 5);
    incident(api, 5);

    const report = await impact(id);
    expect(report.causes.map((cause) => cause.kind)).toEqual(['internet']);
    expect(affected(report.causes[0]!)).toEqual([key(mail), key(site)]);
    expect(report.unrelated).toBe(2);
  });

  it('answers 404 for no such automatic incident and refuses other questions', async () => {
    const app = localService('App', 30);
    const manual = run(
      "INSERT INTO service_incidents(service_id,started_at,reason,origin) VALUES (?,?,?,'manual')",
      app,
      ago(5),
      'manual',
    );
    for (const query of [`?incident=${manual}`, '?incident=999'])
      expect((await lab.call('GET', `/api/inventory/impact${query}`)).statusCode).toBe(404);
    for (const query of ['?incident=0', '?at=123'])
      expect((await lab.call('GET', `/api/inventory/impact${query}`)).statusCode).toBe(400);
    const anonymous = await lab.app.inject({ method: 'GET', url: '/api/inventory/impact' });
    expect(anonymous.statusCode).toBe(401);
  });
});

describe('a large set', () => {
  it('stays bounded and says it left things out', async () => {
    const server = await equipment('Server');
    const indicator = probe('Host ping', 'http://192.168.77.2');
    link(server, indicator, true);
    const many = IMPACT_LIMITS.failures + 60;
    const ids = Array.from({ length: many }, (_, index) =>
      probe(`Probe ${index}`, `http://192.168.78.${index % 250}`),
    );
    for (const [index, id] of ids.entries()) {
      // Chains longer than the depth followed, all ending on the same equipment.
      if (index % 20 === 0) link(server, id);
      else dependency(id, ids[index - 1]!);
      incident(id, 5);
    }
    incident(indicator, 5);
    observe(
      1,
      [indicator, ...ids].map((id) => [id, 'down']),
    );

    const report = await impact();
    expect(report.failing).toBe(IMPACT_LIMITS.failures);
    expect(report.causes.length).toBeLessThanOrEqual(IMPACT_LIMITS.causes);
    for (const cause of report.causes) {
      expect(cause.affected.length).toBeLessThanOrEqual(IMPACT_LIMITS.listed);
      for (const item of cause.affected)
        expect(item.path.length).toBeLessThanOrEqual(IMPACT_LIMITS.depth);
    }
    expect(report.unexplained.length).toBeLessThanOrEqual(IMPACT_LIMITS.listed);
    expect(report.gaps).toContain('truncated');
  });
});

describe('an incident that is still open', () => {
  it('does not use a relation recorded after the failure began', async () => {
    const app = localService('App', 30);
    const database = localService('Database', 32);
    dependency(app, database, 10);
    observe(60, [
      [app, 'down'],
      [database, 'down'],
    ]);
    observe(1, [
      [app, 'down'],
      [database, 'down'],
    ]);
    incident(database, 61);
    const id = incident(app, 60);

    expect((await impact(id)).causes).toEqual([]);
    expect((await impact()).causes).toEqual([]);
  });

  it('never calls a link with no date probable, and says which records are today’s', async () => {
    const indicator = probe('Host ping', 'http://192.168.77.2');
    const server = await equipment('Server');
    const app = localService('App', 30);
    undatedLink(server, indicator, true);
    undatedLink(server, app);
    observe(5, [
      [indicator, 'down'],
      [app, 'down'],
    ]);
    observe(1, [
      [indicator, 'down'],
      [app, 'down'],
    ]);
    incident(indicator, 5);
    const id = incident(app, 5);

    for (const report of [await impact(id), await impact()]) {
      const [cause] = report.causes;
      expect(cause).toMatchObject({ key: server.key, strength: 'possible' });
      expect(codes(cause!.unknown)).toEqual(['link-undated']);
      expect(report.gaps).toContain('current-records');
    }
  });
});

const dependentPair = () => {
  const app = localService('App', 30);
  const database = localService('Database', 32);
  dependency(app, database);
  return { app, database };
};

describe('which failed first', () => {
  it('never names a dependency that answered after this one failed', async () => {
    const { app, database } = dependentPair();
    observe(10, [
      [app, 'down'],
      [database, 'up'],
    ]);
    observe(8, [[database, 'up']]);
    observe(6, [[database, 'down']]);
    observe(1, [
      [app, 'down'],
      [database, 'down'],
    ]);
    incident(app, 10);
    incident(database, 6);

    const report = await impact();
    expect(report.causes).toEqual([]);
    expect(report.unexplained.map((item) => item.key).sort()).toEqual([key(app), key(database)]);
  });

  it('never skips past a dependency to one that failed after it', async () => {
    const app = localService('App', 30);
    const api = localService('Api', 31);
    const database = localService('Database', 32);
    dependency(app, api);
    dependency(api, database);
    observe(20, [
      [api, 'down'],
      [database, 'up'],
      [app, 'up'],
    ]);
    observe(18, [[database, 'up']]);
    observe(16, [[database, 'down']]);
    observe(14, [[app, 'down']]);
    observe(1, [
      [app, 'down'],
      [api, 'down'],
      [database, 'down'],
    ]);
    incident(api, 20);
    incident(database, 16);
    incident(app, 14);

    const report = await impact();
    expect(report.causes.map((cause) => cause.key)).toEqual([key(api)]);
    expect(affected(report.causes[0]!)).toEqual([key(app)]);
    expect(report.unexplained.map((item) => item.key)).toEqual([key(database)]);
  });

  it('never names a dependency that had already recovered', async () => {
    const { app, database } = dependentPair();
    incident(database, 60, 34);
    const id = incident(app, 30, 20);

    expect((await impact(id)).causes).toEqual([]);
  });

  it('only calls it possible when no check says which came first', async () => {
    const { app, database } = dependentPair();
    observe(10, [[app, 'down']]);
    observe(9, [[database, 'down']]);
    observe(1, [
      [app, 'down'],
      [database, 'down'],
    ]);
    incident(app, 10);
    incident(database, 9);

    const [cause] = (await impact()).causes;
    expect(cause).toMatchObject({ key: key(database), strength: 'possible' });
    expect(codes(cause!.supporting)).toEqual(['dependency-failed-near']);
    expect(codes(cause!.unknown)).toEqual(['order-unclear']);
  });
});

const referenceAndSite = () => ({
  reference: probe('Outside', 'https://reference.example.com', true),
  site: publicService('Site'),
});

describe('a reference around the start', () => {
  it('counts an answer after the start against it, whatever failed before', async () => {
    const { reference, site } = referenceAndSite();
    observe(34, [
      [reference, 'down'],
      [site, 'up'],
    ]);
    observe(30, [[site, 'down']]);
    observe(29, [[reference, 'up']]);
    observe(27, [[reference, 'up']]);
    const id = incident(site, 30, 10);

    const [cause] = (await impact(id)).causes;
    expect(cause).toMatchObject({ kind: 'internet', strength: 'possible' });
    expect(codes(cause!.contrary)).toEqual(['reference-answered']);
  });

  it('claims nothing when the reference had recovered by the start', async () => {
    const { reference, site } = referenceAndSite();
    observe(34, [
      [reference, 'down'],
      [site, 'up'],
    ]);
    observe(30, [
      [reference, 'up'],
      [site, 'down'],
    ]);
    observe(28, [[reference, 'up']]);
    const id = incident(site, 30, 10);

    expect((await impact(id)).causes).toEqual([]);
  });

  it('keeps an answer from the middle of the outage', async () => {
    const { reference, site } = referenceAndSite();
    observe(30, [
      [reference, 'down'],
      [site, 'down'],
    ]);
    observe(20, [[reference, 'up']]);
    observe(1, [
      [reference, 'down'],
      [site, 'down'],
    ]);
    incident(site, 30);

    const [cause] = (await impact()).causes;
    expect(cause).toMatchObject({ kind: 'internet', strength: 'possible' });
    expect(codes(cause!.contrary)).toEqual(['reference-answered']);
  });
});

describe('checks that are out of date', () => {
  it('says so even with no open incident', async () => {
    const app = localService('App', 30);
    observe(60, [[app, 'up']]);

    const report = await impact();
    expect(report.failing).toBe(0);
    expect(report.gaps).toContain('stale-checks');
  });
});

describe('bounds on what is read', () => {
  it('reads the history of no more held monitors than it explains', async () => {
    const many = IMPACT_LIMITS.failures + 60;
    const ids = Array.from({ length: many }, (_, index) =>
      probe(`Probe ${index}`, `http://192.168.78.${index % 250}`),
    );
    observe(
      1,
      ids.map((id) => [id, 'held']),
    );
    const prepare = vi.spyOn(lab.sqlite, 'prepare');

    const report = await impact();
    const reads = prepare.mock.calls.filter(([sql]) => sql.includes('AS since')).length;
    prepare.mockRestore();
    expect(reads).toBeLessThanOrEqual(IMPACT_LIMITS.failures);
    expect(report.failing).toBe(IMPACT_LIMITS.failures);
    expect(report.gaps).toContain('truncated');
  });

  it('does not let manual incidents crowd out an automatic one', async () => {
    const app = localService('App', 30);
    observe(1, [[app, 'down']]);
    incident(app, 1000);
    // One open report per monitor, so it takes as many monitors as there are incidents read.
    for (let index = 0; index <= IMPACT_LIMITS.failures * 3; index++)
      run(
        "INSERT INTO service_incidents(service_id,started_at,reason,origin) VALUES (?,?,'manual','manual')",
        probe(`Noisy ${index}`, `http://192.168.79.${index % 250}`),
        ago(100),
      );

    const report = await impact();
    expect(report.failing).toBe(1);
  });
});

describe('where a device runs', () => {
  it('keeps the host of a past incident after an unrelated edit', async () => {
    const indicator = probe('Host ping', 'http://192.168.77.2');
    const server = await equipment('Server');
    const virtual = await equipment('Virtual machine');
    const app = localService('App', 30);
    link(server, indicator, true);
    link(virtual, app);
    const profile = { tags: [], linkType: 'unknown' as const, macs: [], hostUid: server.uid };
    writeProfile(
      lab.sqlite,
      virtual.id,
      { ...profile, icon: '' },
      {
        origin: 'equipment',
        now: ago(1000),
      },
    );
    writeProfile(
      lab.sqlite,
      virtual.id,
      { ...profile, icon: 'lucide:server' },
      { origin: 'equipment' },
    );
    incident(indicator, 30, 20);
    const id = incident(app, 30, 20);

    const [cause] = (await impact(id)).causes;
    expect(cause).toMatchObject({ kind: 'equipment', key: server.key });
  });
});

const saveLinks = (
  asset: { uid: string; id: number },
  links: { monitorId: number; primary: boolean }[],
) => {
  const { version } = lab.sqlite
    .prepare('SELECT version FROM inventory_assets WHERE id=?')
    .get(asset.id) as { version: number };
  return lab.send('PUT', `/api/inventory/assets/${asset.uid}/monitors`, { version, links });
};
const linkDates = (assetId: number) =>
  lab.sqlite
    .prepare(
      `SELECT monitor_id AS monitor, linked_at AS linked, primary_since AS chosen
       FROM inventory_monitor_links WHERE asset_id=? ORDER BY monitor_id`,
    )
    .all(assetId);

describe('the dates of what a person records', () => {
  it('leaves out a link made after the failure began', async () => {
    const indicator = probe('Host ping', 'http://192.168.77.2');
    const server = await equipment('Server');
    const app = localService('App', 30);
    link(server, indicator, true);
    observe(5, [
      [indicator, 'down'],
      [app, 'down'],
    ]);
    observe(1, [
      [indicator, 'down'],
      [app, 'down'],
    ]);
    incident(indicator, 5);
    const id = incident(app, 5);
    await saveLinks(server, [
      { monitorId: indicator, primary: true },
      { monitorId: app, primary: false },
    ]);

    expect((await impact(id)).causes).toEqual([]);
    expect((await impact()).causes).toEqual([]);
  });

  it('keeps the date of what stays when the list is saved again', async () => {
    const server = await equipment('Server');
    const one = localService('One', 30);
    const two = localService('Two', 31);
    const three = localService('Three', 32);
    link(server, one, true);
    undatedLink(server, two);
    const [first, second] = linkDates(server.id);

    await saveLinks(server, [
      { monitorId: one, primary: true },
      { monitorId: two, primary: false },
      { monitorId: three, primary: false },
    ]);

    expect(linkDates(server.id)).toEqual([
      first,
      second,
      { monitor: three, linked: expect.any(Number), chosen: null },
    ]);
  });

  it('does not take an indicator chosen afterwards for the one of that time', async () => {
    const indicator = probe('Host ping', 'http://192.168.77.2');
    const server = await equipment('Server');
    const app = localService('App', 30);
    const wiki = localService('Wiki', 31);
    for (const id of [indicator, app, wiki]) link(server, id);
    observe(5, [
      [indicator, 'down'],
      [app, 'down'],
      [wiki, 'down'],
    ]);
    observe(1, [
      [indicator, 'down'],
      [app, 'down'],
      [wiki, 'down'],
    ]);
    incident(indicator, 5);
    const id = incident(app, 5);
    incident(wiki, 5);
    await saveLinks(server, [
      { monitorId: indicator, primary: true },
      { monitorId: app, primary: false },
      { monitorId: wiki, primary: false },
    ]);

    const [cause] = (await impact(id)).causes;
    expect(cause).toMatchObject({ key: server.key, strength: 'possible' });
    expect(codes(cause!.supporting)).toEqual(['failed-together']);
    expect(codes(cause!.unknown)).toEqual(['indicator-missing']);
  });

  it('dates a new host from when it is chosen', async () => {
    const first = await equipment('First');
    const second = await equipment('Second');
    const virtual = await equipment('Virtual machine');
    const since = () =>
      lab.sqlite
        .prepare('SELECT host_since AS since FROM inventory_devices WHERE asset_id=?')
        .get(virtual.id);
    const write = (hostUid: string | null, at: number) =>
      writeProfile(
        lab.sqlite,
        virtual.id,
        { icon: '', tags: [], linkType: 'unknown', macs: [], hostUid },
        { origin: 'equipment', now: at },
      );

    write(first.uid, 100);
    write(first.uid, 200);
    expect(since()).toEqual({ since: 100 });
    write(second.uid, 300);
    expect(since()).toEqual({ since: 300 });
    write(null, 400);
    expect(since()).toEqual({ since: null });
  });
});

// What a source reports is dated by the item it lists, not by any record, so none of it is read.
it.each([
  ['before', 100, 1],
  ['after', 5, 0],
] as const)(
  'takes the direction of a past wireless link from an identification made %s it',
  async (_, identified, causes) => {
    const point = await equipment('Room AP');
    const client = await equipment('Client');
    const indicator = localService('Point', 1);
    const service = localService('Media', 2);
    link(point, indicator, true);
    link(client, service);
    const source = run(
      "INSERT INTO integration_instances(type,name) VALUES ('synthetic','Controller')",
    );
    run(
      `INSERT INTO inventory_device_sightings(connection_id,generation,external_id,asset_id,
         presence,link_type,access_point_key,first_seen_at,last_seen_at,valid_until)
       VALUES (?,1,'client',?,1,'wifi','ap-1',?,?,?)`,
      source,
      client.id,
      ago(1000),
      ago(1),
      ago(-1),
    );
    run(
      `INSERT INTO inventory_topology_links(asset_id,peer_asset_id,medium,created_at)
       VALUES (?,?,'wireless',?)`,
      client.id,
      point.id,
      ago(100),
    );
    run(
      `INSERT INTO inventory_topology_links(asset_id,connection_id,access_point_key,created_at)
       VALUES (?,?,'ap-1',?)`,
      point.id,
      source,
      ago(identified),
    );
    incident(indicator, 31, 20);
    const id = incident(service, 30, 20);
    expect((await impact(id)).causes).toHaveLength(causes);
  },
);

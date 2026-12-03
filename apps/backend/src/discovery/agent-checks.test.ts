import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createAgentChecks, createDockerPush, PUSH_FRESHNESS_MS } from './index.js';

const actor = { id: 'user:1', ipAddress: '127.0.0.1' };
const catalogue = [
  { key: 'nas-web', name: 'NAS web', type: 'http', interval: 60 },
  { key: 'db', name: 'Postgres', type: 'postgres', interval: 120 },
];
const report = (results: object[] = [], checks: object[] = catalogue) => ({
  version: 1,
  checks,
  results,
});
const result = (key: string, at: number, extra: object = {}) => ({
  key,
  at,
  reason: 'responding',
  latencyMs: 12,
  httpStatus: 200,
  ...extra,
});

let close = () => {};
afterEach(() => close());
function setup() {
  const db = createDatabase(':memory:');
  close = () => db.close();
  const sqlite = getSqliteHandle(db.db);
  let time = 1_800_000_000_000;
  const clock = {
    now: () => time,
    advance: (ms: number) => {
      time += ms;
    },
  };
  const push = createDockerPush(sqlite);
  const checks = createAgentChecks(sqlite, clock.now);
  const source = push.create('Branch office')!;
  const count = (table: string) =>
    (sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n;
  return { sqlite, push, checks, source, clock, count };
}

describe('agent check reports', () => {
  it('stores the catalogue and the newest result per key, nothing more', () => {
    const { checks, source, clock } = setup();
    expect(checks.ingest(source.token, report([result('nas-web', clock.now() - 1000)]))).toBe('ok');
    expect(checks.list(source.id)).toEqual([
      expect.objectContaining({
        key: 'nas-web',
        name: 'NAS web',
        reported: true,
        monitorId: null,
        lastResult: expect.objectContaining({
          status: 'available',
          reason: 'responding',
          httpStatus: 200,
          receivedAt: clock.now(),
          stale: false,
        }),
      }),
      expect.objectContaining({ key: 'db', lastResult: null }),
    ]);
    expect(checks.receivedAt(source.id)).toBe(clock.now());
  });

  it('derives the state from the reason, so an agent cannot contradict it', () => {
    const { checks, source, clock } = setup();
    expect(
      checks.ingest(
        source.token,
        report([result('nas-web', clock.now(), { reason: 'cert-invalid' })]),
      ),
    ).toBe('ok');
    expect(checks.list(source.id)[0].lastResult).toMatchObject({ status: 'unavailable' });
    expect(
      checks.ingest(
        source.token,
        report([result('nas-web', clock.now() + 1, { status: 'available' })]),
      ),
    ).toBe('invalid');
  });

  it.each([
    ['unknown version', { ...report(), version: 2 }],
    ['unknown field', { ...report(), targets: ['10.0.0.1'] }],
    ['response body', report([result('nas-web', 1, { body: '<html>secret</html>' })])],
    ['address in the catalogue', report([], [{ ...catalogue[0], address: 'https://nas.lan' }])],
    ['duplicate key', report([], [catalogue[0], catalogue[0]])],
    ['result twice', report([result('nas-web', 1), result('nas-web', 2)])],
    ['result for a key outside the catalogue', report([result('other', 1)])],
    ['unknown reason', report([result('nas-web', 1, { reason: 'maintenance' })])],
    ['latency out of range', report([result('nas-web', 1, { latencyMs: 60_001 })])],
    ['interval too short', report([], [{ ...catalogue[0], interval: 5 }])],
    ['bad key', report([], [{ ...catalogue[0], key: '../x' }])],
    [
      'too many checks',
      report(
        [],
        Array.from({ length: 101 }, (_, n) => ({ ...catalogue[0], key: `c${n}` })),
      ),
    ],
    ['not an object', 'nope'],
  ])('rejects a report with %s and stores nothing', (_case, payload) => {
    const { checks, source, count } = setup();
    expect(checks.ingest(source.token, payload)).toBe('invalid');
    expect(count('agent_checks')).toBe(0);
    expect(checks.receivedAt(source.id)).toBeNull();
  });

  it('refuses a result from the future, and ignores one that is not newer', () => {
    const { checks, source, clock } = setup();
    expect(checks.ingest(source.token, report([result('nas-web', clock.now() + 61_000)]))).toBe(
      'invalid',
    );
    expect(checks.ingest(source.token, report([result('nas-web', clock.now())]))).toBe('ok');
    clock.advance(30_000);
    expect(
      checks.ingest(
        source.token,
        report([result('nas-web', clock.now() - 30_000, { reason: 'no-response' })]),
      ),
    ).toBe('ok');
    expect(checks.list(source.id)[0].lastResult).toMatchObject({
      reason: 'responding',
      receivedAt: clock.now() - 30_000,
    });
  });

  it('accepts reports only with a current token, and only for that source', () => {
    const { push, checks, source, clock, count } = setup();
    const other = push.create('Other site')!;
    expect(checks.ingest('f'.repeat(64), report())).toBe('unauthorized');
    expect(checks.ingest('not-a-token', report())).toBe('unauthorized');
    expect(checks.ingest(other.token, report([result('nas-web', clock.now())]))).toBe('ok');
    expect(checks.list(source.id)).toEqual([]);
    const rotated = push.rotate(source.id)!;
    expect(checks.ingest(source.token, report())).toBe('unauthorized');
    expect(checks.ingest(rotated, report())).toBe('ok');
    expect(push.revoke(source.id)).toBe(true);
    expect(checks.ingest(rotated, report())).toBe('unauthorized');
    expect(count('agent_checks')).toBe(2);
  });
});

describe('accepting a reported check', () => {
  it('creates a private probe fed by the agent, once, and audits it', () => {
    const { sqlite, checks, source } = setup();
    checks.ingest(source.token, report());
    const created = checks.accept(source.id, 'nas-web', actor);
    expect(created).toMatchObject({ status: 'created' });
    if (created.status !== 'created') throw new Error('not created');
    expect(
      sqlite
        .prepare(
          'SELECT name,check_type AS type,check_interval AS interval,check_url AS url,is_public AS public FROM monitors WHERE id=?',
        )
        .get(created.monitorId),
    ).toEqual({ name: 'NAS web', type: 'http', interval: 60, url: null, public: 0 });
    expect(checks.accept(source.id, 'nas-web', actor)).toEqual({ status: 'exists' });
    expect(checks.accept(source.id, 'missing', actor)).toEqual({ status: 'not-found' });
    expect(
      sqlite.prepare("SELECT detail FROM audit_events WHERE action='agent-check-accept'").all(),
    ).toEqual([{ detail: `${source.id}:nas-web` }]);
  });

  it('follows the agent for type and interval, keeps the person’s name, and keeps a dropped check', () => {
    const { sqlite, checks, source } = setup();
    checks.ingest(source.token, report());
    const created = checks.accept(source.id, 'nas-web', actor);
    if (created.status !== 'created') throw new Error('not created');
    sqlite.prepare("UPDATE monitors SET name='Storage' WHERE id=?").run(created.monitorId);
    checks.ingest(
      source.token,
      report([], [{ key: 'nas-web', name: 'Renamed by agent', type: 'tls', interval: 300 }]),
    );
    expect(
      sqlite
        .prepare(
          'SELECT name,check_type AS type,check_interval AS interval FROM monitors WHERE id=?',
        )
        .get(created.monitorId),
    ).toEqual({ name: 'Storage', type: 'tls', interval: 300 });
    checks.ingest(source.token, report([], [catalogue[1]]));
    // The unaccepted `db` stays as reported; the accepted check stays, marked as no longer reported.
    expect(checks.list(source.id).map(({ key, reported }) => [key, reported])).toEqual([
      ['db', true],
      ['nas-web', false],
    ]);
    expect(checks.accept(source.id, 'nas-web', actor)).toEqual({ status: 'exists' });
    checks.ingest(source.token, report([], []));
    expect(checks.list(source.id).map(({ key }) => key)).toEqual(['nas-web']);
  });

  it('refuses a revoked source, keeps its monitors on revoke and deletes them on removal', () => {
    const { push, checks, source, count } = setup();
    checks.ingest(source.token, report());
    checks.accept(source.id, 'nas-web', actor);
    expect(push.revoke(source.id)).toBe(true);
    expect(checks.accept(source.id, 'db', actor)).toEqual({ status: 'not-found' });
    expect(count('agent_monitors')).toBe(1);
    expect(count('monitors')).toBe(1);
    expect(checks.readings()).toEqual(new Map([[expect.any(Number), { kind: 'none' }]]));
    expect(push.list()[0]).toMatchObject({ agentMonitors: 1 });
    expect(push.remove(source.id)).toBe(true);
    expect(count('monitors')).toBe(0);
    expect(count('agent_monitors')).toBe(0);
  });
});

describe('readings and silence', () => {
  it('reports results, then a stale check, then a silent agent', () => {
    const { checks, source, clock } = setup();
    checks.ingest(source.token, report([result('nas-web', clock.now())]));
    const created = checks.accept(source.id, 'nas-web', actor);
    if (created.status !== 'created') throw new Error('not created');
    const id = created.monitorId;
    expect(checks.readings().get(id)).toEqual({
      kind: 'result',
      reason: 'responding',
      latencyMs: 12,
      httpStatus: 200,
      receivedAt: clock.now(),
    });
    expect(checks.measurers()).toEqual([
      {
        sourceId: source.id,
        name: 'Branch office',
        silent: false,
        monitors: [{ id, name: 'NAS web' }],
      },
    ]);
    // The agent keeps reporting, but this check has produced nothing for 2 intervals + 5 minutes.
    for (let step = 0; step < 4; step++) {
      clock.advance(2 * 60_000);
      checks.ingest(source.token, report());
    }
    expect(checks.readings().get(id)).toEqual({ kind: 'none' });
    clock.advance(PUSH_FRESHNESS_MS + 1);
    expect(checks.readings().get(id)).toEqual({ kind: 'silent' });
    expect(checks.measurers()[0].silent).toBe(true);
    checks.ingest(source.token, report([result('nas-web', clock.now())]));
    expect(checks.readings().get(id)).toMatchObject({ kind: 'result' });
  });

  it('gives agents a full window after Homora starts, and after a token rotation', () => {
    const { sqlite, push, source, clock } = setup();
    const before = createAgentChecks(sqlite, clock.now);
    before.ingest(source.token, report());
    before.accept(source.id, 'nas-web', actor);
    clock.advance(60 * 60_000);
    const restarted = createAgentChecks(sqlite, clock.now);
    expect(restarted.measurers()[0].silent).toBe(false);
    clock.advance(PUSH_FRESHNESS_MS + 1);
    expect(restarted.measurers()[0].silent).toBe(true);
    push.rotate(source.id);
    // Rotation uses real time; a checker started now sees the rotation as fresh.
    expect(createAgentChecks(sqlite).measurers()[0].silent).toBe(false);
  });
});

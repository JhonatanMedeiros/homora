import { afterEach, describe, expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { MeasurementTransition } from './measurement.js';
import { createMeasurers, type AgentMeasurer } from './measurers.js';
import type { ServiceStatus } from './monitor.js';

let close = () => {};
afterEach(() => close());

const local = [1, 2, 3, 4].map((id) => ({ id, name: `Local ${id}` }));
const remote = [11, 12, 13, 14].map((id) => ({
  id,
  name: `Remote ${id}`,
  agentSourceId: 'branch',
}));
const rows = [...local, ...remote];

const state = (
  status: ServiceStatus['status'],
  minute: number,
  reason: ServiceStatus['reason'] = status === 'available' ? 'responding' : 'no-response',
): ServiceStatus => ({
  status,
  reason,
  lastAttempt: new Date(Date.UTC(2026, 11, 2, 12, minute)).toISOString(),
  httpStatus: null,
  latencyMs: null,
});
const all = (pick: (id: number) => ServiceStatus) =>
  Object.fromEntries(rows.map(({ id }) => [id, pick(id)]));

function setup() {
  const db = createDatabase(':memory:');
  close = () => db.close();
  const sqlite = getSqliteHandle(db.db);
  const transitions: MeasurementTransition[] = [];
  let listed = true;
  let agent: AgentMeasurer = {
    sourceId: 'branch',
    name: 'Branch office',
    silent: false,
    monitors: remote.map(({ id, name }) => ({ id, name })),
  };
  const measurers = createMeasurers(
    sqlite,
    (transition) => transitions.push(transition),
    () => (listed ? [agent] : []),
  );
  const incidents = () =>
    sqlite
      .prepare(
        'SELECT reason,source_id AS sourceId,ended_at IS NULL AS open FROM measurement_incidents ORDER BY id',
      )
      .all();
  return {
    measurers,
    transitions,
    incidents,
    setAgent: (change: Partial<AgentMeasurer>) => {
      agent = { ...agent, ...change };
    },
    revoke: () => {
      listed = false;
    },
    reopen: () =>
      createMeasurers(
        sqlite,
        (transition) => transitions.push(transition),
        () => (listed ? [agent] : []),
      ),
  };
}

describe('one measurement guard per measurer', () => {
  it('opens one incident naming the agent when it goes silent, and closes it when it reports', () => {
    const { measurers, transitions, incidents, setAgent } = setup();
    measurers.observe(
      rows,
      all(() => state('available', 1)),
      1,
    );
    setAgent({ silent: true });
    const unknown = all((id) =>
      id > 10 ? { ...state('available', 1), status: 'unknown' } : state('available', 2),
    );
    measurers.observe(rows, unknown, 2);
    measurers.observe(rows, unknown, 3);
    expect(incidents()).toEqual([{ reason: 'agent-silent', sourceId: 'branch', open: 1 }]);
    expect(transitions).toEqual([
      expect.objectContaining({ kind: 'down', agentName: 'Branch office', at: 2 }),
    ]);
    expect(transitions[0].incident).toMatchObject({ failing: 4, measured: 4 });
    // Homora's own measurer is untouched, and only the agent's monitors read as unmeasured.
    expect(measurers.current()).toBeNull();
    expect(measurers.currentFor(11)).toMatchObject({ reason: 'agent-silent' });
    expect(measurers.currentFor(1)).toBeNull();
    const shown = measurers.present(unknown);
    expect(shown[11]).toMatchObject({ status: 'unknown', unmeasured: true });
    expect(shown[1]).not.toHaveProperty('unmeasured');
    setAgent({ silent: false });
    measurers.observe(
      rows,
      all(() => state('available', 4)),
      4,
    );
    expect(incidents()).toEqual([{ reason: 'agent-silent', sourceId: 'branch', open: 0 }]);
    expect(transitions.map(({ kind }) => kind)).toEqual(['down', 'up']);
  });

  it('judges a broken agent network apart from Homora, and masks only that agent’s monitors', () => {
    const { measurers, incidents } = setup();
    const failing = (minute: number) =>
      all((id) => (id > 10 ? state('unavailable', minute) : state('available', minute)));
    measurers.observe(rows, failing(1), 1);
    measurers.observe(rows, failing(2), 2);
    expect(incidents()).toEqual([{ reason: 'no-response', sourceId: 'branch', open: 1 }]);
    expect(measurers.current()).toBeNull();
    const local = { ...failing(3), 1: state('unavailable', 3) };
    const masked = measurers.mask(local);
    expect(masked[11].status).toBe('unknown');
    // A local monitor failing with the same reason is Homora's business: it stays a failure.
    expect(masked[1].status).toBe('unavailable');
  });

  it('keeps a silence incident across a restart and closes it when the source is revoked', () => {
    const { measurers, incidents, setAgent, transitions, revoke, reopen } = setup();
    setAgent({ silent: true });
    measurers.observe(
      rows,
      all(() => state('available', 1)),
      1,
    );
    const restarted = reopen();
    restarted.observe(
      rows,
      all(() => state('available', 2)),
      2,
    );
    expect(incidents()).toEqual([{ reason: 'agent-silent', sourceId: 'branch', open: 1 }]);
    expect(transitions).toHaveLength(1);
    // Revoking is deliberate, not a recovery to report as measured again; the incident just ends.
    revoke();
    restarted.observe(
      rows,
      all(() => state('available', 3)),
      3,
    );
    expect(incidents()).toEqual([{ reason: 'agent-silent', sourceId: 'branch', open: 0 }]);
  });
});

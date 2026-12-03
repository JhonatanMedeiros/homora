import type { DatabaseSync } from 'node:sqlite';
import type { Service } from '@homora/shared';
import { AGENT_SILENT, createMeasurementGuard, type MeasurementTransition } from './measurement.js';
import type { ServiceStatus } from './monitor.js';

/** A remote agent that feeds monitors: a measurer of its own (ADR 0045). */
export type AgentMeasurer = {
  sourceId: string;
  name: string;
  /** No report of checks within the freshness window. */
  silent: boolean;
  monitors: { id: number; name: string }[];
};

type Row = Pick<Service, 'id' | 'name'> & { agentSourceId?: string | null };
type Guard = ReturnType<typeof createMeasurementGuard>;

/** Groups states by the measurer of each monitor; null is Homora. */
function byMeasurer(states: Record<number, ServiceStatus>, measuredBy: Map<number, string>) {
  const own = new Map<string | null, Record<number, ServiceStatus>>();
  for (const [key, state] of Object.entries(states)) {
    const sourceId = measuredBy.get(Number(key)) ?? null;
    const group = own.get(sourceId) ?? {};
    group[Number(key)] = state;
    own.set(sourceId, group);
  }
  return own;
}

/** While an agent is silent, its unknown monitors say they are not measured rather than down. */
function markUnmeasured(guard: Guard, shown: Record<number, ServiceStatus>) {
  if (guard.current()?.reason !== AGENT_SILENT) return shown;
  return Object.fromEntries(
    Object.entries(shown).map(([id, state]) => [
      id,
      state.status === 'unknown' ? { ...state, unmeasured: true } : state,
    ]),
  );
}

type States = Record<number, ServiceStatus>;
type Apply = (guard: Guard, own: States) => States;

/** Applies each measurer's view to its own monitors only. */
function applyPerMeasurer(
  states: States,
  measuredBy: Map<number, string>,
  guardOf: (sourceId: string | null) => Guard | undefined,
  apply: Apply,
) {
  const result: States = {};
  for (const [sourceId, group] of byMeasurer(states, measuredBy)) {
    const guard = guardOf(sourceId);
    Object.assign(result, guard ? apply(guard, group) : group);
  }
  return result;
}

/** A guard per agent source, created on first sight and dropped once its source is gone. */
function createAgentGuards(
  db: DatabaseSync,
  onTransition: (transition: MeasurementTransition) => void,
  agents: () => AgentMeasurer[],
) {
  const guards = new Map<string, Guard>();
  const names = new Map<string, string>();
  const guardFor = (sourceId: string) => {
    const existing = guards.get(sourceId);
    if (existing) return existing;
    const guard = createMeasurementGuard(
      db,
      (transition) => onTransition({ ...transition, agentName: names.get(sourceId) ?? '' }),
      sourceId,
    );
    guards.set(sourceId, guard);
    return guard;
  };
  return {
    get: (sourceId: string) => guards.get(sourceId),
    observe(rows: Row[], states: Record<number, ServiceStatus>, at: number) {
      const listed = agents();
      for (const agent of listed) {
        names.set(agent.sourceId, agent.name);
        const guard = guardFor(agent.sourceId);
        guard.silence(agent.silent, agent.monitors, at);
        const own = rows.filter((row) => row.agentSourceId === agent.sourceId);
        if (!agent.silent) guard.observe(own, states, at);
      }
      // A revoked or emptied source is deliberate, not silence: close what its silence opened.
      const active = new Set(listed.map(({ sourceId }) => sourceId));
      for (const [sourceId, guard] of guards) {
        if (active.has(sourceId)) continue;
        guard.silence(false, [], at);
        if (!guard.current()) guards.delete(sourceId);
      }
    },
  };
}

/**
 * One measurement guard per measurer: Homora for the monitors it probes, and each remote agent for
 * the monitors it reports. A broken agent network never masks Homora's failures or the reverse,
 * and an agent that stops reporting opens one incident instead of one per monitor.
 */
export function createMeasurers(
  db: DatabaseSync,
  onTransition: (transition: MeasurementTransition) => void,
  agents: () => AgentMeasurer[],
) {
  const homora = createMeasurementGuard(db, onTransition);
  const agentGuards = createAgentGuards(db, onTransition, agents);
  /** Which agent measures each monitor, as of the last observation. */
  let measuredBy = new Map<number, string>();

  const split = (states: Record<number, ServiceStatus>, apply: Apply) =>
    applyPerMeasurer(
      states,
      measuredBy,
      (id) => (id === null ? homora : agentGuards.get(id)),
      apply,
    );

  return {
    /** Homora's own measurement incident; what every existing reader means by "the measurer". */
    current: () => homora.current(),

    /** The incident in progress for the measurer of a monitor, if any. */
    currentFor(monitorId: number) {
      const sourceId = measuredBy.get(monitorId);
      if (sourceId === undefined) return homora.current();
      return agentGuards.get(sourceId)?.current() ?? null;
    },

    observe(rows: Row[], states: Record<number, ServiceStatus>, at = Date.now()) {
      homora.observe(
        rows.filter((row) => !row.agentSourceId),
        states,
        at,
      );
      measuredBy = new Map(
        rows.flatMap((row) => (row.agentSourceId ? [[row.id, row.agentSourceId] as const] : [])),
      );
      agentGuards.observe(rows, states, at);
    },

    /** States for incidents and notifications: each measurer masks only its own monitors. */
    mask: (states: Record<number, ServiceStatus>) => split(states, (guard, own) => guard.mask(own)),

    /** States for the interface: an agent's monitors read as unmeasured while it is silent. */
    present: (states: Record<number, ServiceStatus>) =>
      split(states, (guard, own) => markUnmeasured(guard, guard.present(own))),
  };
}

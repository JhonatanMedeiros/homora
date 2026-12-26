/**
 * The failure impact report (ADR 0080): likely causes with the evidence for and against each, what
 * they affect and the way there. It only reads; no alert, incident or state is touched.
 */
import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import type { ImpactCause, ImpactEntry, ImpactNode, ImpactReport } from '@homora/contracts';
import { heartbeats, monitors, services, syncDatabase } from '@homora/db';
import { IMPACT_LIMITS, type ImpactGap } from '@homora/shared';
import {
  checksBetween,
  isConnectivityReference,
  monitoringTargets,
  referenceKind,
  resolveCheckTarget,
} from '../../monitoring/index.js';
import type { MonitorStates } from '../monitor-links.js';
import { failingCauses, sharedEquipmentCauses } from './impact-causes.js';
import { connectivityCauses } from './impact-connectivity.js';
import type { CauseDraft, ImpactInput, Reference } from './impact-evidence.js';
import { currentFailures, incidentFailures, type Moment } from './impact-failures.js';
import { impactGraph, monitorKey } from './impact-graph.js';
import { readImpactRelations, type Equipment } from './impact-relations.js';

/** How long checks are kept; before that there is nothing to weigh. */
const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/** Which monitors are references, and which addresses the others are reached at. */
function networkPaths(db: DatabaseSync) {
  const references: Reference[] = [];
  const targets = new Map<number, boolean>();
  for (const monitor of monitoringTargets(db)) {
    // An agent measures from somewhere else, so Homora's own connectivity says nothing about it.
    if (monitor.agentSourceId) continue;
    let kind: Reference['kind'];
    try {
      kind = referenceKind(resolveCheckTarget(monitor));
    } catch {
      continue;
    }
    if (isConnectivityReference(monitor)) references.push({ monitorId: monitor.id, kind });
    else targets.set(monitor.id, kind === 'public');
  }
  return { references, targets };
}

const isProbable = (cause: CauseDraft) =>
  cause.direct && cause.contrary.length === 0 && cause.unknown.length === 0;

function findCauses(input: ImpactInput) {
  const network = connectivityCauses(input);
  const failing = failingCauses(input);
  const explained = new Set<string>();
  for (const cause of [...network.filter((item) => isProbable(item)), ...failing]) {
    explained.add(cause.key);
    for (const key of cause.affected.keys()) explained.add(key);
  }
  const rest = input.explain.filter((item) => !item.held && !explained.has(item.key));
  return [...network, ...failing, ...sharedEquipmentCauses(input, rest)];
}

/** The nodes a cause stands on, so none of them is also listed as unexplained. */
const accounted = (cause: CauseDraft) => [
  cause.key,
  ...cause.affected.keys(),
  ...cause.supporting.flatMap((item) => (item.key ? [item.key] : [])),
];

function monitorNames(db: DatabaseSync) {
  return new Map(
    syncDatabase(db)
      .select({
        id: monitors.id,
        name: monitors.name,
        card: services.id,
        heartbeat: heartbeats.monitorId,
      })
      .from(monitors)
      .leftJoin(services, eq(services.id, monitors.id))
      .leftJoin(heartbeats, eq(heartbeats.monitorId, monitors.id))
      .all()
      .map((row) => [monitorKey(row.id), row]),
  );
}

function monitorType(monitor: { card: number | null; heartbeat: number | null }) {
  if (monitor.card !== null) return 'service';
  if (monitor.heartbeat !== null) return 'heartbeat';
  return 'probe';
}

/** The only fields a node has, so nothing else about a thing can travel with it. */
function describeNodes(
  db: DatabaseSync,
  /** Each node with the moment its records are read at. */
  keys: ReadonlyMap<string, number>,
  equipment: ReadonlyMap<string, Equipment>,
  input: ImpactInput,
  answered: ReadonlySet<string>,
): ImpactNode[] {
  const names = monitorNames(db);
  const stateOf = (key: string): ImpactNode['state'] => {
    const indicator = input.indicator(key, keys.get(key)!);
    const read = indicator === undefined ? key : monitorKey(indicator.monitorId);
    const failure = input.failures.get(read);
    if (failure) return failure.stale ? 'unknown' : failure.held ? 'held' : 'down';
    return answered.has(read) ? 'up' : 'unknown';
  };
  const node = (key: string, rest: Pick<ImpactNode, 'type' | 'name'> & Partial<ImpactNode>) => ({
    key,
    state: stateOf(key),
    serviceId: null,
    assetUid: null,
    ...rest,
  });
  return [...keys.keys()].flatMap((key): ImpactNode[] => {
    if (key === 'internet' || key === 'local-network') return [node(key, { type: key, name: '' })];
    const record = equipment.get(key);
    if (record) return [node(key, { type: 'equipment', name: record.name, assetUid: record.uid })];
    const monitor = names.get(key);
    if (!monitor) return [];
    return [
      node(key, {
        type: monitorType(monitor),
        name: monitor.name,
        serviceId: monitor.card,
      }),
    ];
  });
}

export function readImpact(
  db: DatabaseSync,
  states: MonitorStates,
  incidentId: number | null,
  now = Date.now(),
): ImpactReport | null {
  const moment: Moment | null =
    incidentId === null
      ? currentFailures(db, states, now)
      : incidentFailures(db, states, incidentId, now);
  if (!moment) return null;
  const { anchor, failures, explain, past } = moment;
  const relations = readImpactRelations(db, past);
  const graph = impactGraph(relations.edges);
  const paths = networkPaths(db);
  const current = states();
  const input: ImpactInput = {
    failures,
    explain,
    graph,
    indicator: relations.indicator,
    // One incident is explained by the records of when it began; each failure now, by its own.
    recordsAt: (effect) => anchor?.start ?? effect.start,
    references: paths.references,
    targets: paths.targets,
    stale: (id) => !past && (current.get(id)?.stale ?? true),
    answeringNow: (id) =>
      !past && current.get(id)?.status === 'available' && current.get(id)?.stale === false,
    checks: (ids, from, to) => checksBetween(db, ids, from, Math.min(to, now)),
  };

  const all = findCauses(input);
  // For one incident, only what has to do with it.
  const causes = anchor ? all.filter((cause) => accounted(cause).includes(anchor.key)) : all;
  causes.sort(
    (a, b) =>
      Number(isProbable(b)) - Number(isProbable(a)) ||
      b.affected.size - a.affected.size ||
      a.key.localeCompare(b.key),
  );
  const covered = new Set(causes.flatMap((cause) => accounted(cause)));
  const open = explain.filter((item) => !covered.has(item.key));
  const unexplained = anchor ? open.filter((item) => item.key === anchor.key) : open;

  const recordsAt = (key: string) => input.recordsAt(input.failures.get(key)!);
  /** A cause is described as of the first failure it explains. */
  const causeAt = (cause: { affected: ReadonlyMap<string, unknown> }) =>
    Math.min(...[...cause.affected.keys()].map((key) => recordsAt(key)));
  const entry = (key: string, path: ImpactEntry['path']): ImpactEntry => ({
    key,
    path,
    host: graph.host(key, recordsAt(key)),
  });
  const shown: ImpactCause[] = causes.slice(0, IMPACT_LIMITS.causes).map((cause) => ({
    id: `${cause.kind}:${cause.key}`,
    kind: cause.kind,
    confidence: 'inferred',
    strength: isProbable(cause) ? 'probable' : 'possible',
    key: cause.key,
    host: graph.host(cause.key, causeAt(cause)),
    supporting: cause.supporting,
    contrary: cause.contrary,
    unknown: cause.unknown,
    affected: [...cause.affected]
      .slice(0, IMPACT_LIMITS.listed)
      .map(([key, path]) => entry(key, path)),
    affectedTotal: cause.affected.size,
  }));
  const listed = unexplained.slice(0, IMPACT_LIMITS.listed).map((item) => entry(item.key, []));

  const used = new Map<string, number>();
  const mark = (key: string, at: number) => used.set(key, used.get(key) ?? at);
  const answered = new Set<string>();
  const markEntry = (item: ImpactEntry) => {
    for (const step of [{ key: item.key }, ...item.path, ...item.host])
      mark(step.key, recordsAt(item.key));
  };
  for (const item of listed) markEntry(item);
  causes.slice(0, IMPACT_LIMITS.causes).forEach((draft, index) => {
    const cause = shown[index]!;
    const at = causeAt(draft);
    for (const item of cause.affected) markEntry(item);
    mark(cause.key, at);
    for (const step of cause.host) mark(step.key, at);
    for (const item of [...cause.supporting, ...cause.contrary, ...cause.unknown])
      if (item.key) mark(item.key, at);
    for (const item of cause.contrary) if (item.key) answered.add(item.key);
  });

  const gaps: ImpactGap[] = ['unrecorded-relations'];
  if (paths.references.length === 0) gaps.push('no-references');
  // Marks and addresses are today's, and so are the undated links a live failure is read with.
  if (anchor || explain.length > 0) gaps.push('current-records');
  if (moment.unmeasured) gaps.push('measurement-held');
  if (anchor && anchor.start < now - RETENTION_MS) gaps.push('outside-retention');
  if (explain.some((item) => item.stale)) gaps.push('stale-failures');
  if (paths.references.some((item) => input.stale(item.monitorId))) gaps.push('stale-references');
  // A check not read lately may hide a failure that opened no incident.
  if (
    !anchor &&
    [...current].some(([id, state]) => state.stale && !moment.failures.has(monitorKey(id)))
  )
    gaps.push('stale-checks');
  if (
    moment.truncated ||
    causes.length > shown.length ||
    unexplained.length > listed.length ||
    shown.some((cause) => cause.affectedTotal > cause.affected.length)
  )
    gaps.push('truncated');

  return {
    generatedAt: now,
    incidentId,
    failing: explain.length,
    unconfirmed: explain.filter((item) => item.held || item.stale).length,
    causes: shown,
    unexplained: listed,
    unexplainedTotal: unexplained.length,
    unrelated: anchor
      ? explain.filter((item) => item.key !== anchor.key && !covered.has(item.key)).length
      : 0,
    nodes: describeNodes(db, used, relations.equipment, input, answered),
    gaps,
  };
}

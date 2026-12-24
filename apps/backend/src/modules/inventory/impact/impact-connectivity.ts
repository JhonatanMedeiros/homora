/**
 * Whether Homora's own path was lost, told only by the probes a person marked as connectivity
 * references (ADR 0059). Without a reference that failed there is no such cause.
 */
import { IMPACT_LIMITS } from '@homora/shared';
import {
  answeredThroughout,
  draft,
  note,
  noteNeighbors,
  together,
  type CauseDraft,
  type Failure,
  type ImpactInput,
} from './impact-evidence.js';
import { monitorKey } from './impact-graph.js';

const NETWORKS = [
  // A public reference says nothing about a private target; a private one concerns every target.
  { kind: 'internet', reference: 'public', applies: (isPublic: boolean) => isPublic },
  { kind: 'local-network', reference: 'private', applies: () => true },
] as const;

export function connectivityCauses(input: ImpactInput): CauseDraft[] {
  const clusters = together(input.explain.filter((item) => input.targets.has(item.monitorId)));
  return NETWORKS.flatMap(({ kind, reference, applies }) => {
    const ids = input.references
      .filter((item) => item.kind === reference)
      .map((item) => item.monitorId);
    if (ids.length === 0) return [];
    const cause = draft(kind, kind);
    const healthy = new Set<number>();
    let held = 0;
    for (const cluster of clusters) {
      const members = cluster.filter((item) => applies(input.targets.get(item.monitorId)!));
      if (members.length === 0) continue;
      const at = members[0]!.start;
      const read = referenceReadings(input, ids, at);
      // No reference seen failing means no cause, however many services failed.
      if (read.failed.length === 0) continue;
      addMembers(cause, members);
      held += members.filter((item) => item.held).length;
      for (const id of read.failed) note(cause.supporting, 'reference-failed', monitorKey(id));
      for (const id of read.answered) note(cause.contrary, 'reference-answered', monitorKey(id));
      for (const id of read.stale) note(cause.unknown, 'reference-stale', monitorKey(id));
      for (const id of read.silent) note(cause.unknown, 'reference-no-reading', monitorKey(id));
      const others = [...input.targets]
        .filter(([id, isPublic]) => applies(isPublic) && !input.failures.has(monitorKey(id)))
        .map(([id]) => id);
      for (const id of answeredThroughout(input, others, at)) healthy.add(id);
    }
    if (cause.affected.size === 0) return [];
    // What is over can hardly be behind what is still failing.
    for (const id of ids.filter((item) => input.answeringNow(item))) {
      const key = monitorKey(id);
      if (cause.supporting.some((item) => item.key === key))
        note(cause.contrary, 'reference-recovered', key);
    }
    if (held > 0) note(cause.supporting, 'checks-held', null, held);
    noteNeighbors(
      cause,
      [...healthy].sort((a, b) => a - b),
    );
    // A reference that could not be read leaves the question open.
    cause.direct = cause.unknown.length === 0;
    return [cause];
  });
}

function addMembers(cause: CauseDraft, members: readonly Failure[]) {
  for (const item of members)
    cause.affected.set(item.key, [{ relation: 'reached-through', key: cause.key }]);
}

function referenceReadings(input: ImpactInput, ids: readonly number[], at: number) {
  const stale = ids.filter((id) => input.stale(id));
  const current = ids.filter((id) => !input.stale(id));
  const tallies = input.checks(
    current,
    at - IMPACT_LIMITS.togetherMs,
    at + IMPACT_LIMITS.togetherMs,
  );
  return {
    stale,
    silent: current.filter((id) => !tallies.has(id)),
    failed: current.filter((id) => (tallies.get(id)?.failed ?? 0) > 0),
    answered: current.filter((id) => {
      const tally = tallies.get(id);
      return tally !== undefined && tally.failed === 0 && tally.answered > 0;
    }),
  };
}

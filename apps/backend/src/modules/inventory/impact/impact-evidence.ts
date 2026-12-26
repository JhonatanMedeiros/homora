/** What the rules that find causes read, and the shape of a cause while it is being built. */
import type { ImpactCause, ImpactStep } from '@homora/contracts';
import { IMPACT_LIMITS, type ImpactCauseKind } from '@homora/shared';
import type { CheckTally } from '../../monitoring/index.js';
import type { ImpactGraph } from './impact-graph.js';
import { monitorKey } from './impact-graph.js';
import type { Indicator } from './impact-relations.js';

export type Failure = {
  monitorId: number;
  key: string;
  start: number;
  /** Null while it goes on. */
  end: number | null;
  /** Homora could not judge the check (ADR 0059): affected perhaps, never proof of an outage. */
  held: boolean;
  /** Still open, but not read recently enough to say what it is now. */
  stale: boolean;
};

export type Reference = { monitorId: number; kind: 'public' | 'private' };

export type ImpactInput = {
  /** Every failure that may explain another or be explained, by node key. */
  failures: ReadonlyMap<string, Failure>;
  /** The ones to explain. */
  explain: readonly Failure[];
  graph: ImpactGraph;
  /** The monitor a person had chosen at `at` to stand for a piece of equipment. */
  indicator: (key: string, at: number) => Indicator | undefined;
  /** The moment whose records explain a failure: when it, or the incident asked about, began. */
  recordsAt: (effect: Failure) => number;
  references: readonly Reference[];
  /** Monitors Homora checks itself, references aside, and whether each address is public. */
  targets: ReadonlyMap<number, boolean>;
  /** Its latest check succeeded and is current; only ever true for what is still going on. */
  answeringNow: (monitorId: number) => boolean;
  /** Not read recently enough to be evidence about now. */
  stale: (monitorId: number) => boolean;
  checks: (monitorIds: readonly number[], from: number, to: number) => Map<number, CheckTally>;
};

export type CauseDraft = {
  kind: ImpactCauseKind;
  key: string;
  supporting: ImpactCause['supporting'];
  contrary: ImpactCause['contrary'];
  unknown: ImpactCause['unknown'];
  /** Failing node to the way from it to the cause. */
  affected: Map<string, ImpactStep[]>;
  /** A cause without direct evidence is never more than possible. */
  direct: boolean;
};

export const draft = (kind: ImpactCauseKind, key: string): CauseDraft => ({
  kind,
  key,
  supporting: [],
  contrary: [],
  unknown: [],
  affected: new Map(),
  direct: true,
});

/** Adds one piece of evidence once. */
export function note<T extends string>(
  list: { code: T; key: string | null; count: number | null }[],
  code: T,
  key: string | null = null,
  count: number | null = null,
) {
  if (!list.some((item) => item.code === code && item.key === key)) list.push({ code, key, count });
}

/** Failures whose start is within the window of the first of them. */
export function together(failures: readonly Failure[]): Failure[][] {
  const groups: Failure[][] = [];
  for (const failure of [...failures].sort(
    (a, b) => a.start - b.start || a.monitorId - b.monitorId,
  )) {
    const group = groups.at(-1);
    if (group && failure.start - group[0]!.start <= IMPACT_LIMITS.togetherMs) group.push(failure);
    else groups.push([failure]);
  }
  return groups;
}

/** Answered and never failed in the minutes after `at`. */
export function answeredThroughout(input: ImpactInput, monitorIds: readonly number[], at: number) {
  const read = monitorIds.filter((id) => !input.stale(id));
  const tallies = input.checks(read, at, at + IMPACT_LIMITS.togetherMs);
  return read.filter((id) => {
    const tally = tallies.get(id);
    return tally !== undefined && tally.answered > 0 && tally.failed === 0 && tally.held === 0;
  });
}

/** Names the first few neighbours that kept answering, and counts the others. */
export function noteNeighbors(cause: CauseDraft, monitorIds: readonly number[]) {
  for (const id of monitorIds.slice(0, IMPACT_LIMITS.named))
    note(cause.contrary, 'neighbor-answered', monitorKey(id));
  if (monitorIds.length > IMPACT_LIMITS.named)
    note(cause.contrary, 'neighbor-answered', null, monitorIds.length - IMPACT_LIMITS.named);
}

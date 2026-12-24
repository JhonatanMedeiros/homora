/**
 * Causes read from recorded relations. A failing thing upstream that was already failing when
 * something resting on it failed is a candidate, and only the furthest one is named. Equipment
 * with no failing indicator is suspected only when several things on it failed together.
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
import { monitorKey, stepsOf } from './impact-graph.js';

/** The failure that shows a node was down: its own, or that of the equipment's indicator. */
function failureOf(input: ImpactInput, key: string): Failure | undefined {
  const indicator = input.indicators.get(key);
  const failure = input.failures.get(indicator === undefined ? key : monitorKey(indicator));
  return failure && !failure.held && !failure.stale ? failure : undefined;
}

/** Began no later than the effect, give or take a check, and was still going when it did. */
const couldExplain = (cause: Failure, effect: Failure) =>
  cause.start <= effect.start + IMPACT_LIMITS.togetherMs &&
  (cause.end === null || cause.end >= effect.start - IMPACT_LIMITS.togetherMs);

/** The furthest failing things `effect` rests on, and the loop each is part of. */
function rootsOf(input: ImpactInput, effect: Failure) {
  const { graph } = input;
  const failing = [...graph.upstream(effect.key).keys()].filter((key) => {
    if (input.indicators.get(key) === effect.monitorId) return false;
    const failure = failureOf(input, key);
    return failure !== undefined && couldExplain(failure, effect);
  });
  const rests = (from: string, on: string) => graph.upstream(from).has(on);
  const roots = failing.filter(
    (key) => !failing.some((other) => other !== key && rests(key, other) && !rests(other, key)),
  );
  // Things that rest on each other have no direction: one of them stands for the loop.
  const found = new Map<string, boolean>();
  for (const root of roots) {
    const loop = [...failing, effect.key].filter(
      (other) => other !== root && rests(root, other) && rests(other, root),
    );
    const named = [root, ...loop].sort((a, b) => a.localeCompare(b))[0]!;
    if (named !== effect.key) found.set(named, loop.length > 0);
  }
  return found;
}

export function failingCauses(input: ImpactInput): CauseDraft[] {
  const causes = new Map<string, CauseDraft>();
  const starts = new Map<string, number>();
  for (const effect of input.explain) {
    if (effect.held) continue;
    for (const [key, loop] of rootsOf(input, effect)) {
      const path = input.graph.upstream(effect.key).get(key);
      if (!path) continue;
      let cause = causes.get(key);
      if (!cause) {
        const indicator = input.indicators.get(key);
        causes.set(key, (cause = draft(indicator === undefined ? 'dependency' : 'equipment', key)));
        note(
          cause.supporting,
          indicator === undefined ? 'dependency-failed' : 'indicator-failed',
          indicator === undefined ? key : monitorKey(indicator),
        );
      }
      cause.affected.set(effect.key, stepsOf(path));
      if (path.some((edge) => edge.undated)) note(cause.unknown, 'link-undated');
      if (loop) note(cause.unknown, 'loop');
      starts.set(key, Math.min(starts.get(key) ?? effect.start, effect.start));
    }
  }
  for (const cause of causes.values()) healthyNeighbors(input, cause, starts.get(cause.key)!);
  return [...causes.values()];
}

/** What else rests on the cause and kept answering. */
function healthyNeighbors(input: ImpactInput, cause: CauseDraft, at: number) {
  const indicator = input.indicators.get(cause.key);
  const resting = input.graph
    .downstream(cause.key)
    .flatMap((key) => (key.startsWith('monitor:') ? [Number(key.slice('monitor:'.length))] : []))
    .filter((id) => id !== indicator && !input.failures.has(monitorKey(id)))
    .sort((a, b) => a - b);
  noteNeighbors(cause, answeredThroughout(input, resting, at));
}

type Suspect = { key: string; members: Failure[] };

function suspects(input: ImpactInput, unexplained: readonly Failure[]): Suspect[] {
  const on = new Map<string, Failure[]>();
  for (const effect of unexplained)
    for (const key of input.graph.upstream(effect.key).keys()) {
      if (!key.startsWith('equipment:') || input.indicators.get(key) === effect.monitorId) continue;
      if (failureOf(input, key)) continue;
      on.set(key, [...(on.get(key) ?? []), effect]);
    }
  const found = [...on].flatMap(([key, members]) =>
    together(members)
      .filter((group) => group.length > 1)
      .map((group) => ({ key, members: group })),
  );
  // The equipment that covers more failures, or the nearer of two that cover the same ones.
  return found.filter(
    (item) =>
      !found.some(
        (other) =>
          other !== item &&
          item.members.every((member) => other.members.includes(member)) &&
          (other.members.length > item.members.length ||
            input.graph.upstream(other.key).has(item.key)),
      ),
  );
}

export function sharedEquipmentCauses(
  input: ImpactInput,
  unexplained: readonly Failure[],
): CauseDraft[] {
  const causes = new Map<string, CauseDraft>();
  for (const { key, members } of suspects(input, unexplained)) {
    let cause = causes.get(key);
    if (!cause) causes.set(key, (cause = draft('equipment', key)));
    cause.direct = false;
    for (const member of members) {
      const path = input.graph.upstream(member.key).get(key)!;
      cause.affected.set(member.key, stepsOf(path));
      if (path.some((edge) => edge.undated)) note(cause.unknown, 'link-undated');
    }
    note(cause.supporting, 'failed-together', null, cause.affected.size);
    indicatorEvidence(input, cause, members[0]!.start);
    healthyNeighbors(input, cause, members[0]!.start);
  }
  return [...causes.values()];
}

function indicatorEvidence(input: ImpactInput, cause: CauseDraft, at: number) {
  const indicator = input.indicators.get(cause.key);
  if (indicator === undefined) return note(cause.unknown, 'indicator-missing');
  const key = monitorKey(indicator);
  if (input.stale(indicator)) return note(cause.unknown, 'indicator-stale', key);
  const tally = input.checks([indicator], at, at + IMPACT_LIMITS.togetherMs).get(indicator);
  if (tally && tally.failed > 0) return note(cause.supporting, 'indicator-failed', key);
  if (tally && tally.answered > 0 && tally.held === 0)
    return note(cause.contrary, 'indicator-answered', key);
  return note(cause.unknown, 'indicator-no-reading', key);
}

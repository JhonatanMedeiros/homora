/**
 * Causes read from recorded relations. A failing thing upstream that was already failing when
 * something resting on it failed is a candidate, and only the furthest one is named. One first
 * seen failing just after is only ever possible. Equipment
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
function failureOf(input: ImpactInput, key: string, at: number): Failure | undefined {
  const indicator = input.indicator(key, at);
  const failure = input.failures.get(
    indicator === undefined ? key : monitorKey(indicator.monitorId),
  );
  return failure && !failure.held && !failure.stale ? failure : undefined;
}

/**
 * Whether `cause` was already failing when `effect` began. Checks are periodic, so one first seen
 * failing shortly after may still have been, unless it answered in between.
 */
function orderOf(input: ImpactInput, cause: Failure, effect: Failure) {
  if (cause.end !== null && cause.end <= effect.start) return null;
  if (cause.start <= effect.start) return 'already';
  if (cause.start > effect.start + IMPACT_LIMITS.togetherMs) return null;
  const between = input.checks([cause.monitorId], effect.start, cause.start - 1);
  return (between.get(cause.monitorId)?.answered ?? 0) > 0 ? null : 'unclear';
}

type Root = { loop: boolean; unclear: boolean };

/** The furthest failing things `effect` rests on, and the loop each is part of. */
function rootsOf(input: ImpactInput, effect: Failure) {
  const { graph } = input;
  const at = input.recordsAt(effect);
  const upstream = graph.upstream(effect.key, at);
  const found = new Map(
    [...upstream.keys()].flatMap((key) => {
      if (input.indicator(key, at)?.monitorId === effect.monitorId) return [];
      const failure = failureOf(input, key, at);
      const order = failure && orderOf(input, failure, effect);
      return order ? [[key, { failure, unclear: order === 'unclear' }] as const] : [];
    }),
  );
  // What failed after something on the way cannot have reached `effect` through it.
  const failing = new Map(
    [...found].filter(([key, { failure }]) =>
      upstream.get(key)!.every((step) => {
        const nearer = step.parent === key ? undefined : found.get(step.parent);
        return !nearer || orderOf(input, failure, nearer.failure) !== null;
      }),
    ),
  );
  const keys = [...failing.keys()];
  const rests = (from: string, on: string) => graph.upstream(from, at).has(on);
  // Something further up whose order is unclear does not replace one known to be failing already.
  const roots = keys.filter(
    (key) =>
      !keys.some(
        (other) =>
          other !== key &&
          rests(key, other) &&
          !rests(other, key) &&
          (!failing.get(other)!.unclear || failing.get(key)!.unclear),
      ),
  );
  // Things that rest on each other have no direction: one of them stands for the loop.
  const named = new Map<string, Root>();
  for (const root of roots) {
    const loop = [...keys, effect.key].filter(
      (other) => other !== root && rests(root, other) && rests(other, root),
    );
    const key = [root, ...loop].sort((a, b) => a.localeCompare(b))[0]!;
    if (key !== effect.key)
      named.set(key, { loop: loop.length > 0, unclear: failing.get(key)?.unclear ?? false });
  }
  return named;
}

export function failingCauses(input: ImpactInput): CauseDraft[] {
  const causes = new Map<string, CauseDraft>();
  const starts = new Map<string, { effect: number; records: number; known: boolean }>();
  for (const effect of input.explain) {
    if (effect.held) continue;
    const at = input.recordsAt(effect);
    for (const [key, { loop, unclear }] of rootsOf(input, effect)) {
      const path = input.graph.upstream(effect.key, at).get(key);
      if (!path) continue;
      let cause = causes.get(key);
      if (!cause) causes.set(key, (cause = draft('dependency', key)));
      cause.affected.set(effect.key, stepsOf(path));
      if (path.some((edge) => edge.undated)) note(cause.unknown, 'link-undated');
      if (loop) note(cause.unknown, 'loop');
      if (unclear) note(cause.unknown, 'order-unclear');
      const seen = starts.get(key);
      starts.set(key, {
        effect: Math.min(seen?.effect ?? effect.start, effect.start),
        records: Math.min(seen?.records ?? at, at),
        known: !unclear || (seen?.known ?? false),
      });
    }
  }
  for (const cause of causes.values()) {
    const { effect, records, known } = starts.get(cause.key)!;
    ownFailure(input, cause, records, known);
    healthyNeighbors(input, cause, effect, records);
  }
  return [...causes.values()];
}

/** The failure of the cause itself, said as "already failing" only when that is known. */
function ownFailure(input: ImpactInput, cause: CauseDraft, at: number, known: boolean) {
  const indicator = input.indicator(cause.key, at);
  if (indicator === undefined)
    return note(
      cause.supporting,
      known ? 'dependency-failed' : 'dependency-failed-near',
      cause.key,
    );
  cause.kind = 'equipment';
  if (indicator.undated) note(cause.unknown, 'link-undated');
  note(cause.supporting, 'indicator-failed', monitorKey(indicator.monitorId));
}

/** What else rests on the cause and kept answering. */
function healthyNeighbors(input: ImpactInput, cause: CauseDraft, since: number, records: number) {
  const indicator = input.indicator(cause.key, records)?.monitorId;
  const resting = input.graph
    .downstream(cause.key, records)
    .flatMap((key) => (key.startsWith('monitor:') ? [Number(key.slice('monitor:'.length))] : []))
    .filter((id) => id !== indicator && !input.failures.has(monitorKey(id)))
    .sort((a, b) => a - b);
  noteNeighbors(cause, answeredThroughout(input, resting, since));
}

type Suspect = { key: string; members: Failure[] };

function suspects(input: ImpactInput, unexplained: readonly Failure[]): Suspect[] {
  const on = new Map<string, Failure[]>();
  for (const effect of unexplained) {
    const at = input.recordsAt(effect);
    for (const key of input.graph.upstream(effect.key, at).keys()) {
      if (!key.startsWith('equipment:')) continue;
      if (input.indicator(key, at)?.monitorId === effect.monitorId) continue;
      if (failureOf(input, key, at)) continue;
      on.set(key, [...(on.get(key) ?? []), effect]);
    }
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
            input.graph.upstream(other.key, input.recordsAt(other.members[0]!)).has(item.key)),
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
      const path = input.graph.upstream(member.key, input.recordsAt(member)).get(key)!;
      cause.affected.set(member.key, stepsOf(path));
      if (path.some((edge) => edge.undated)) note(cause.unknown, 'link-undated');
    }
    note(cause.supporting, 'failed-together', null, cause.affected.size);
    const records = input.recordsAt(members[0]!);
    indicatorEvidence(input, cause, members[0]!.start, records);
    healthyNeighbors(input, cause, members[0]!.start, records);
  }
  return [...causes.values()];
}

function indicatorEvidence(input: ImpactInput, cause: CauseDraft, at: number, records: number) {
  const chosen = input.indicator(cause.key, records);
  if (chosen === undefined) return note(cause.unknown, 'indicator-missing');
  if (chosen.undated) note(cause.unknown, 'link-undated');
  const indicator = chosen.monitorId;
  const key = monitorKey(indicator);
  if (input.stale(indicator)) return note(cause.unknown, 'indicator-stale', key);
  const tally = input.checks([indicator], at, at + IMPACT_LIMITS.togetherMs).get(indicator);
  if (tally && tally.failed > 0) return note(cause.supporting, 'indicator-failed', key);
  if (tally && tally.answered > 0 && tally.held === 0)
    return note(cause.contrary, 'indicator-answered', key);
  return note(cause.unknown, 'indicator-no-reading', key);
}

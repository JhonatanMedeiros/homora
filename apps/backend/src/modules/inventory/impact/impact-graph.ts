/**
 * What rests on what, walked in both directions with a visited set and a depth limit, so a loop
 * in the records ends the walk instead of repeating it.
 */
import type { ImpactStep } from '@homora/contracts';
import { IMPACT_LIMITS, type ImpactRelation } from '@homora/shared';

/** `child` rests on `parent`. */
export type ImpactEdge = {
  child: string;
  parent: string;
  relation: Exclude<ImpactRelation, 'reached-through'>;
  /** Whether the record held at that moment; an undated one cannot say and always answers yes. */
  holds: (at: number) => boolean;
  /** The record has no start, so it does not show that it held then. */
  undated: boolean;
};

export const monitorKey = (id: number) => `monitor:${id}`;

const grouped = (edges: readonly ImpactEdge[], side: 'child' | 'parent') => {
  const map = new Map<string, ImpactEdge[]>();
  for (const edge of edges) {
    const list = map.get(edge[side]);
    if (list) list.push(edge);
    else map.set(edge[side], [edge]);
  }
  return map;
};

export function impactGraph(edges: readonly ImpactEdge[]) {
  // Of two records for the same step, the dated one is followed.
  const ordered = [...edges].sort(
    (a, b) =>
      a.child.localeCompare(b.child) ||
      a.parent.localeCompare(b.parent) ||
      Number(a.undated) - Number(b.undated),
  );
  const up = grouped(ordered, 'child');
  const down = grouped(ordered, 'parent');
  const walk = (
    start: string,
    at: number,
    map: Map<string, ImpactEdge[]>,
    side: 'child' | 'parent',
  ) => {
    const found = new Map<string, ImpactEdge[]>();
    const queue: { key: string; path: ImpactEdge[] }[] = [{ key: start, path: [] }];
    for (let index = 0; index < queue.length; index++) {
      const { key, path } = queue[index]!;
      if (path.length >= IMPACT_LIMITS.depth) continue;
      for (const edge of map.get(key) ?? []) {
        const next = edge[side];
        if (next === start || found.has(next) || !edge.holds(at)) continue;
        const reached = [...path, edge];
        found.set(next, reached);
        queue.push({ key: next, path: reached });
      }
    }
    return found;
  };
  const above = new Map<string, Map<string, ImpactEdge[]>>();
  return {
    /** Everything `key` rested on at `at`, each with the shortest way there. */
    upstream(key: string, at: number) {
      const cached = `${key}@${at}`;
      let found = above.get(cached);
      if (!found) above.set(cached, (found = walk(key, at, up, 'parent')));
      return found;
    },
    /** Everything that rested on `key`. */
    downstream: (key: string, at: number) => [...walk(key, at, down, 'child').keys()],
    /** The equipment `key` was linked to and what that ran on; the first recorded at each step. */
    host(key: string, at: number): ImpactStep[] {
      const steps: ImpactStep[] = [];
      const seen = new Set([key]);
      let current = key;
      while (steps.length < IMPACT_LIMITS.depth) {
        const edge = (up.get(current) ?? []).find(
          (item) =>
            !seen.has(item.parent) &&
            item.holds(at) &&
            (item.relation === 'runs-on' || (steps.length === 0 && item.relation === 'linked-to')),
        );
        if (!edge) break;
        steps.push({ relation: edge.relation, key: edge.parent });
        seen.add(edge.parent);
        current = edge.parent;
      }
      return steps;
    },
  };
}
export type ImpactGraph = ReturnType<typeof impactGraph>;

export const stepsOf = (path: readonly ImpactEdge[]): ImpactStep[] =>
  path.map((edge) => ({ relation: edge.relation, key: edge.parent }));

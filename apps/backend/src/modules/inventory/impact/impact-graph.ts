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
  /** The record has no start, so it does not show that it held at a past moment. */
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
  const ordered = [...edges].sort(
    (a, b) => a.child.localeCompare(b.child) || a.parent.localeCompare(b.parent),
  );
  const up = grouped(ordered, 'child');
  const down = grouped(ordered, 'parent');
  const walk = (start: string, map: Map<string, ImpactEdge[]>, side: 'child' | 'parent') => {
    const found = new Map<string, ImpactEdge[]>();
    const queue: { key: string; path: ImpactEdge[] }[] = [{ key: start, path: [] }];
    for (let index = 0; index < queue.length; index++) {
      const { key, path } = queue[index]!;
      if (path.length >= IMPACT_LIMITS.depth) continue;
      for (const edge of map.get(key) ?? []) {
        const next = edge[side];
        if (next === start || found.has(next)) continue;
        const reached = [...path, edge];
        found.set(next, reached);
        queue.push({ key: next, path: reached });
      }
    }
    return found;
  };
  const above = new Map<string, Map<string, ImpactEdge[]>>();
  return {
    /** Everything `key` rests on, each with the shortest way there. */
    upstream(key: string) {
      let found = above.get(key);
      if (!found) above.set(key, (found = walk(key, up, 'parent')));
      return found;
    },
    /** Everything that rests on `key`. */
    downstream: (key: string) => [...walk(key, down, 'child').keys()],
    /** The equipment `key` is linked to and what that runs on; the first recorded at each step. */
    host(key: string): ImpactStep[] {
      const steps: ImpactStep[] = [];
      const seen = new Set([key]);
      let at = key;
      while (steps.length < IMPACT_LIMITS.depth) {
        const edge = (up.get(at) ?? []).find(
          (item) =>
            !seen.has(item.parent) &&
            (item.relation === 'runs-on' || (steps.length === 0 && item.relation === 'linked-to')),
        );
        if (!edge) break;
        steps.push({ relation: edge.relation, key: edge.parent });
        seen.add(edge.parent);
        at = edge.parent;
      }
      return steps;
    },
  };
}
export type ImpactGraph = ReturnType<typeof impactGraph>;

export const stepsOf = (path: readonly ImpactEdge[]): ImpactStep[] =>
  path.map((edge) => ({ relation: edge.relation, key: edge.parent }));

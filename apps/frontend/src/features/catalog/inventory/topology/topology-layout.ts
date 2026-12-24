/**
 * Where each node is drawn: every group of joined nodes as a tree read left to right, groups one
 * under the other, and the nodes joined to nothing in rows below. The same input always gives the
 * same picture, and a cycle only adds a line.
 */
export const NODE = { width: 176, height: 60 } as const;
const GAP = { x: 64, y: 16 } as const;
const column = (depth: number) => depth * (NODE.width + GAP.x);
const row = (index: number) => index * (NODE.height + GAP.y);
/** How many of the nodes joined to nothing share a row. */
const LOOSE_PER_ROW = 3;

export type Point = { x: number; y: number };
type Line = { from: string; to: string };

function neighbours(ids: readonly string[], lines: readonly Line[]) {
  const map = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const { from, to } of lines) {
    if (from === to || !map.has(from) || !map.has(to)) continue;
    map.get(from)!.push(to);
    map.get(to)!.push(from);
  }
  return map;
}

/** The tree of one group, from its most joined node; `seen` collects what belongs to it. */
function tree(
  root: string,
  joined: ReadonlyMap<string, string[]>,
  seen: Set<string>,
): { depth: Map<string, number>; children: Map<string, string[]> } {
  const depth = new Map([[root, 0]]);
  const children = new Map<string, string[]>();
  seen.add(root);
  const queue = [root];
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index]!;
    for (const next of joined.get(id)!) {
      if (seen.has(next)) continue;
      seen.add(next);
      depth.set(next, depth.get(id)! + 1);
      children.set(id, [...(children.get(id) ?? []), next]);
      queue.push(next);
    }
  }
  return { depth, children };
}

/** Puts one tree from `top` down, and returns the first free row under it. */
function place(
  root: string,
  { depth, children }: ReturnType<typeof tree>,
  top: number,
  at: Map<string, Point>,
) {
  let free = top;
  const stack: [string, boolean][] = [[root, false]];
  while (stack.length > 0) {
    const [id, done] = stack.pop()!;
    const below = children.get(id) ?? [];
    if (!done && below.length > 0) {
      stack.push([id, true]);
      for (let index = below.length - 1; index >= 0; index--) stack.push([below[index]!, false]);
      continue;
    }
    const y = done ? (at.get(below[0]!)!.y + at.get(below.at(-1)!)!.y) / 2 : row(free++);
    at.set(id, { x: column(depth.get(id)!), y });
  }
  return free;
}

export function layoutTopology(ids: readonly string[], lines: readonly Line[]) {
  const joined = neighbours(ids, lines);
  const at = new Map<string, Point>();
  const seen = new Set<string>();
  const roots = ids
    .filter((id) => joined.get(id)!.length > 0)
    .sort((a, b) => joined.get(b)!.length - joined.get(a)!.length);
  let free = 0;
  for (const root of roots)
    if (!seen.has(root)) free = place(root, tree(root, joined, seen), free, at);
  const loose = ids.filter((id) => joined.get(id)!.length === 0);
  for (const [index, id] of loose.entries())
    at.set(id, {
      x: column(index % LOOSE_PER_ROW),
      y: row(free + Math.floor(index / LOOSE_PER_ROW)),
    });
  const points = [...at.values()];
  return {
    at,
    width: Math.max(0, ...points.map((point) => point.x + NODE.width)),
    height: Math.max(0, ...points.map((point) => point.y + NODE.height)),
  };
}

export type Edge = { from: string; to: string };

const adjacency = (edges: readonly Edge[], reverse: boolean) => {
  const map = new Map<string, string[]>();
  for (const { from, to } of edges) {
    const [start, end] = reverse ? [to, from] : [from, to];
    const list = map.get(start);
    if (list) list.push(end);
    else map.set(start, [end]);
  }
  return map;
};

/** Nodes in the order a depth-first walk finishes them, without recursion. */
function finishOrder(next: ReadonlyMap<string, string[]>) {
  const seen = new Set<string>();
  const order: string[] = [];
  for (const root of next.keys()) {
    const stack: [string, boolean][] = [[root, false]];
    while (stack.length > 0) {
      const [node, done] = stack.pop()!;
      if (done) order.push(node);
      else if (!seen.has(node)) {
        seen.add(node);
        stack.push([node, true]);
        for (const other of next.get(node) ?? []) stack.push([other, false]);
      }
    }
  }
  return order;
}

/** The directed edges that are part of a cycle (both ends in one strongly connected group). */
export function cyclicEdges<T extends Edge>(edges: readonly T[]): T[] {
  const backward = adjacency(edges, true);
  const group = new Map<string, number>();
  const order = finishOrder(adjacency(edges, false));
  for (let index = order.length - 1; index >= 0; index--) {
    const stack = [order[index]!];
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (group.has(node)) continue;
      group.set(node, index);
      stack.push(...(backward.get(node) ?? []));
    }
  }
  return edges.filter(({ from, to }) => group.has(from) && group.get(from) === group.get(to));
}

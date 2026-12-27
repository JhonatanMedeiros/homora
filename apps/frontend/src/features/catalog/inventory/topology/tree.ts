/**
 * The joined nodes as trees: every link says "from rests on to", so `to` is drawn first and what
 * hangs from it to its right. The same input always gives the same trees, a cycle only adds a line,
 * and many leaves of one node fold into a group so that a large network is still a drawing.
 */
import type { Topology, TopologyLink, TopologyNode } from '@homora/contracts';
import { TOPOLOGY_LIMITS } from '@homora/shared';

type Branch = { node: TopologyNode; link: TopologyLink | null; children: Branch[] };

export type Forest = {
  roots: Branch[];
  /** Links the trees do not use. */
  extra: TopologyLink[];
  /** Nodes joined to nothing. */
  loose: TopologyNode[];
};

/** What a person recorded decides the shape before what a source reports. */
const PRIORITY: Record<TopologyLink['origin'], number> = {
  'manual-link': 0,
  'device-host': 1,
  'service-record': 2,
  'address-plan': 3,
  source: 4,
};

type Edge = { other: string; link: TopologyLink };

function adjacency(nodes: ReadonlyMap<string, TopologyNode>, links: readonly TopologyLink[]) {
  const joined = new Map<string, Edge[]>();
  const add = (id: string, edge: Edge) => {
    const held = joined.get(id);
    if (held) held.push(edge);
    else joined.set(id, [edge]);
  };
  const ordered = [...links].sort((a, b) => PRIORITY[a.origin] - PRIORITY[b.origin]);
  for (const link of ordered) {
    if (link.from === link.to || !nodes.has(link.from) || !nodes.has(link.to)) continue;
    add(link.from, { other: link.to, link });
    add(link.to, { other: link.from, link });
  }
  return joined;
}

export function buildForest({ nodes, links }: Pick<Topology, 'nodes' | 'links'>): Forest {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const joined = adjacency(byId, links);
  const rests = new Set(links.map((link) => link.from));
  // A node that rests on nothing is a better start than one that only is well joined.
  const starts = nodes
    .filter((node) => joined.has(node.id))
    .sort(
      (a, b) =>
        // Where the internet enters, when a person said so, is where its tree starts.
        Number(b.kind === 'internet') - Number(a.kind === 'internet') ||
        Number(rests.has(a.id)) - Number(rests.has(b.id)) ||
        joined.get(b.id)!.length - joined.get(a.id)!.length,
    );
  const seen = new Set<string>();
  const used = new Set<TopologyLink>();
  const roots: Branch[] = [];
  for (const start of starts) {
    if (seen.has(start.id)) continue;
    seen.add(start.id);
    const root: Branch = { node: start, link: null, children: [] };
    roots.push(root);
    const queue = [root];
    for (let index = 0; index < queue.length; index++) {
      const branch = queue[index]!;
      for (const { other, link } of joined.get(branch.node.id)!) {
        if (seen.has(other)) continue;
        seen.add(other);
        used.add(link);
        const child: Branch = { node: byId.get(other)!, link, children: [] };
        branch.children.push(child);
        queue.push(child);
      }
    }
  }
  return {
    roots,
    extra: links.filter((link) => !used.has(link) && link.from !== link.to),
    loose: nodes.filter((node) => !joined.has(node.id)),
  };
}

export type NodeItem = {
  kind: 'node';
  id: string;
  parent: string | null;
  depth: number;
  node: TopologyNode;
  link: TopologyLink | null;
  /** How many hang from it, drawn or folded. */
  below: number;
  /** Set while a person has collapsed it: what it hides, so that a problem is not hidden. */
  folded?: { count: number; offline: number };
};

export type GroupItem = {
  kind: 'group';
  id: string;
  parent: string;
  depth: number;
  members: TopologyNode[];
  expanded: boolean;
  /** Members of an open group left out so the drawing keeps its limit. */
  omitted: number;
};

export type Item = NodeItem | GroupItem;

/** Above this many joined nodes, leaves of the same parent start to fold. */
export const FOLD_ABOVE = 60;
/** How many leaves a parent keeps before they fold, and how many problems stay out of the fold. */
export const LEAVES_SHOWN = 8;

const troubled = ({ node, link }: Branch) =>
  node.status === 'offline' || node.conflicts.length > 0 || (link?.conflicts.length ?? 0) > 0;

type Fold = {
  above: number;
  open: ReadonlySet<string>;
  room: number;
  closed: ReadonlySet<string>;
};

/** Everything under a branch, counted without recursion so that a long chain is safe. */
function under({ children }: Branch) {
  const queue = [...children];
  for (let index = 0; index < queue.length; index++) queue.push(...queue[index]!.children);
  return {
    count: queue.length,
    offline: queue.filter(({ node }) => node.status === 'offline').length,
  };
}

/** The lowest hubs: what collapsing everything closes, leaving how the network is built. */
export function lowestHubs(forest: Forest) {
  const found = new Set<string>();
  const queue = [...forest.roots];
  for (let index = 0; index < queue.length; index++) {
    const { node, children } = queue[index]!;
    queue.push(...children);
    if (children.length > 0 && children.every((child) => child.children.length === 0))
      found.add(node.id);
  }
  return found;
}

/** Parents before children, in the order they are read. */
function walk(roots: readonly Branch[], { above, open, room, closed }: Fold) {
  const items: Item[] = [];
  let left = room;
  type Step =
    | { branch: Branch; parent: string | null; depth: number }
    | { group: GroupItem; rest: Branch[] };
  const stack: Step[] = [];
  for (let index = roots.length - 1; index >= 0; index -= 1)
    stack.push({ branch: roots[index]!, parent: null, depth: 0 });
  while (stack.length > 0) {
    const step = stack.pop()!;
    if ('group' in step) {
      const { group, rest } = step;
      items.push(group);
      if (!group.expanded) continue;
      // An opened group always shows some, even when the drawing is already at its limit.
      const shown = rest.slice(0, Math.max(LEAVES_SHOWN, left));
      left -= shown.length;
      group.omitted = rest.length - shown.length;
      for (const { node, link } of shown)
        items.push({
          kind: 'node',
          id: node.id,
          parent: group.parent,
          depth: group.depth,
          node,
          link,
          below: 0,
        });
      continue;
    }
    const { branch, parent, depth } = step;
    const id = branch.node.id;
    const collapsed = closed.has(id) && branch.children.length > 0;
    items.push({
      kind: 'node',
      id,
      parent,
      depth,
      node: branch.node,
      link: branch.link,
      below: branch.children.length,
      ...(collapsed ? { folded: under(branch) } : {}),
    });
    if (collapsed) continue;
    const inner = branch.children.filter((child) => child.children.length > 0);
    const leaves = branch.children.filter((child) => child.children.length === 0);
    const folds = leaves.length > above;
    const apart = folds
      ? new Set(leaves.filter((child) => troubled(child)).slice(0, LEAVES_SHOWN))
      : new Set(leaves);
    const next: Step[] = [...inner, ...apart].map((child) => ({
      branch: child,
      parent: id,
      depth: depth + 1,
    }));
    const rest = leaves.filter((child) => !apart.has(child));
    if (rest.length > 0) {
      const groupId = `group:${id}`;
      next.push({
        group: {
          kind: 'group',
          id: groupId,
          parent: id,
          depth: depth + 1,
          members: rest.map((child) => child.node),
          expanded: open.has(groupId),
          omitted: 0,
        },
        rest,
      });
    }
    for (let index = next.length - 1; index >= 0; index--) stack.push(next[index]!);
  }
  return items;
}

/**
 * What is drawn, or null when even folded it passes the limit. `unfolded` is for a search, which
 * asks to see what it found.
 */
export function visibleItems(
  forest: Forest,
  open: ReadonlySet<string>,
  unfolded = false,
  limit: number = TOPOLOGY_LIMITS.drawnNodes,
  /** Nodes a person collapsed; a search opens them all. */
  closed: ReadonlySet<string> = new Set<string>(),
): Item[] | null {
  const groups = new Set<string>();
  const kept = unfolded ? new Set<string>() : closed;
  const fold = (above: number, shown: ReadonlySet<string>, room: number) =>
    walk(forest.roots, { above, open: shown, room, closed: kept });
  const count = fold(Infinity, groups, 0).length;
  if (unfolded && count <= limit) return fold(Infinity, open, 0);
  const attempts = count <= FOLD_ABOVE ? [Infinity, LEAVES_SHOWN, 1] : [LEAVES_SHOWN, 1];
  for (const above of attempts) {
    const folded = fold(above, groups, 0);
    if (folded.length <= limit) return fold(above, open, limit - folded.length);
  }
  return null;
}

/** Five columns, the depth of a house with a switch and access points, fit a 1280 px screen. */
export const NODE = { width: 172, height: 44 } as const;
const GAP = { x: 28, y: 8 } as const;
/**
 * A drawing with traffic on it: the columns stand further apart, five of them still within the frame
 * of a 1440 px screen, and the last `stub` of each line runs straight into the child, on a row no
 * other link uses.
 */
export const RATED = { gap: 50, stub: 34 } as const;
export type Point = { x: number; y: number };

/** How far below its first child a parent may sit, so that a long list does not hide its start. */
const DROP = 6;

/**
 * Leaves take a row each in reading order, and a parent sits halfway between its first and last
 * child, or near the first one when the list is long.
 */
export function layout(
  items: readonly Item[],
  shift = 0,
  height: number = NODE.height,
  gap: number = GAP.x,
) {
  const column = (depth: number) => depth * (NODE.width + gap);
  const row = (index: number) => index * (height + GAP.y);
  const children = new Map<string, string[]>();
  for (const item of items) {
    if (item.parent === null) continue;
    const held = children.get(item.parent);
    if (held) held.push(item.id);
    else children.set(item.parent, [item.id]);
  }
  const at = new Map<string, Point>();
  let free = 0;
  for (const item of items)
    if (!children.has(item.id)) at.set(item.id, { x: column(item.depth + shift), y: row(free++) });
  // Children come after their parent, so reading backwards places them first.
  for (let index = items.length - 1; index >= 0; index--) {
    const item = items[index]!;
    const below = children.get(item.id);
    if (!below) continue;
    const first = at.get(below[0]!)!.y;
    const middle = (first + at.get(below.at(-1)!)!.y) / 2;
    at.set(item.id, { x: column(item.depth + shift), y: Math.min(middle, first + row(DROP)) });
  }
  const points = [...at.values()];
  return {
    at,
    width: Math.max(0, ...points.map((point) => point.x + NODE.width)),
    height: Math.max(0, ...points.map((point) => point.y + height)),
  };
}

/** The links from a node up to where its tree starts. */
export function pathTo(items: readonly Item[], selected: string | null) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const links = new Set<TopologyLink['id']>();
  let item = selected === null ? undefined : byId.get(selected);
  while (item?.kind === 'node' && item.link) {
    links.add(item.link.id);
    item = item.parent === null ? undefined : byId.get(item.parent);
  }
  return links;
}

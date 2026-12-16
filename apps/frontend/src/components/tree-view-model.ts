export type TreeItem = { id: string; parentId: string | null };

export type TreeRow = TreeItem & {
  /** 1 for a root. */
  level: number;
  position: number;
  setSize: number;
  hasChildren: boolean;
  open: boolean;
};

/**
 * The rows on screen, depth first, keeping the order siblings arrive in. An item whose parent is
 * not listed is shown as a root rather than dropped.
 */
export function arrangeTree(items: readonly TreeItem[], closed: ReadonlySet<string>): TreeRow[] {
  const known = new Set(items.map((item) => item.id));
  const children = new Map<string | null, TreeItem[]>();
  for (const item of items) {
    const parentId = item.parentId !== null && known.has(item.parentId) ? item.parentId : null;
    const siblings = children.get(parentId) ?? [];
    siblings.push({ id: item.id, parentId });
    children.set(parentId, siblings);
  }
  const rows: TreeRow[] = [];
  const visit = (parentId: string | null, level: number) => {
    const siblings = children.get(parentId) ?? [];
    for (const [index, item] of siblings.entries()) {
      const hasChildren = children.has(item.id);
      const open = hasChildren && !closed.has(item.id);
      rows.push({
        ...item,
        level,
        position: index + 1,
        setSize: siblings.length,
        hasChildren,
        open,
      });
      if (open) visit(item.id, level + 1);
    }
  };
  visit(null, 1);
  return rows;
}

export type TreeMove = { type: 'focus'; id: string } | { type: 'open' } | { type: 'close' };

/** What a navigation key does from a row; `null` when it does nothing. */
export function moveInTree(rows: readonly TreeRow[], row: TreeRow, key: string): TreeMove | null {
  const index = rows.findIndex((item) => item.id === row.id);
  const to = (target: TreeRow | undefined): TreeMove | null =>
    target && target.id !== row.id ? { type: 'focus', id: target.id } : null;
  switch (key) {
    case 'ArrowDown':
      return to(rows[index + 1]);
    case 'ArrowUp':
      return to(rows[index - 1]);
    case 'Home':
      return to(rows[0]);
    case 'End':
      return to(rows.at(-1));
    case 'ArrowRight':
      if (!row.hasChildren) return null;
      return row.open ? to(rows[index + 1]) : { type: 'open' };
    case 'ArrowLeft':
      if (row.open) return { type: 'close' };
      return to(rows.find((item) => item.id === row.parentId));
    default:
      return null;
  }
}

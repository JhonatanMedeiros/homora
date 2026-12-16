import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@homora/ui/lib/utils';
import { arrangeTree, moveInTree, type TreeItem, type TreeRow } from './tree-view-model';

/** Which branches are closed and which row holds the single tab stop. */
function useTree(items: readonly TreeItem[], selected: string | null) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set());
  const [focused, setFocused] = useState<string | null>(null);
  const rows = arrangeTree(items, closed);
  const shown = (id: string | null) => rows.some((row) => row.id === id);
  const tabStop = [focused, selected].find((id) => shown(id)) ?? rows[0]?.id;
  const setOpen = (id: string, open: boolean) =>
    setClosed((current) => {
      const next = new Set(current);
      if (open) next.delete(id);
      else next.add(id);
      return next;
    });
  return { rows, tabStop, setFocused, setOpen };
}

/**
 * A keyboard tree over a flat list: arrows move, Right opens or enters a branch, Left closes it or
 * goes to the parent, Home and End jump, Enter and Space select.
 */
export function TreeView({
  label,
  items,
  selected,
  onSelect,
  renderItem,
}: {
  label: string;
  items: readonly TreeItem[];
  selected: string | null;
  onSelect: (id: string) => void;
  renderItem: (id: string) => ReactNode;
}) {
  const { rows, tabStop, setFocused, setOpen } = useTree(items, selected);
  const list = useRef<HTMLUListElement>(null);
  const focus = (id: string) => {
    setFocused(id);
    list.current?.querySelector<HTMLElement>(`[data-tree-id="${CSS.escape(id)}"]`)?.focus();
  };
  const onKeyDown = (event: KeyboardEvent, row: TreeRow) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect(row.id);
      return;
    }
    const move = moveInTree(rows, row, event.key);
    if (!move) return;
    event.preventDefault();
    if (move.type === 'focus') focus(move.id);
    else setOpen(row.id, move.type === 'open');
  };
  return (
    <ul ref={list} role="tree" aria-label={label} className="flex min-w-0 flex-col">
      {rows.map((row) => (
        <li
          key={row.id}
          role="treeitem"
          data-tree-id={row.id}
          aria-level={row.level}
          aria-setsize={row.setSize}
          aria-posinset={row.position}
          aria-expanded={row.hasChildren ? row.open : undefined}
          aria-selected={row.id === selected}
          tabIndex={row.id === tabStop ? 0 : -1}
          onFocus={() => setFocused(row.id)}
          onKeyDown={(event) => onKeyDown(event, row)}
          onClick={() => onSelect(row.id)}
          className={cn(
            'flex min-h-11 cursor-pointer items-stretch rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
            row.id === selected ? 'bg-primary/10' : 'hover:bg-muted',
          )}
        >
          {Array.from({ length: row.level - 1 }, (_, depth) => (
            <span
              key={depth}
              aria-hidden="true"
              className="ml-1 w-2 shrink-0 border-l sm:ml-2 sm:w-3"
            />
          ))}
          {/* Pointer shortcut only: the keyboard opens and closes with the arrow keys. */}
          <span
            aria-hidden="true"
            data-testid="tree-toggle"
            className="flex w-8 shrink-0 items-center justify-center text-muted-foreground"
            onClick={(event) => {
              if (!row.hasChildren) return;
              event.stopPropagation();
              setOpen(row.id, !row.open);
              focus(row.id);
            }}
          >
            {row.hasChildren && (
              <ChevronRight
                className={cn('size-4 transition-transform', row.open && 'rotate-90')}
              />
            )}
          </span>
          <span className="flex min-w-0 flex-1 items-center py-1 pr-2">{renderItem(row.id)}</span>
        </li>
      ))}
    </ul>
  );
}

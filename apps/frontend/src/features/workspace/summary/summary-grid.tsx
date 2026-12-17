import { GripVertical, MoreHorizontal, Scaling } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { Button } from '@homora/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@homora/ui/dropdown-menu';
import { cn } from '@homora/ui/lib/utils';
import { limitsOf, mediumWidth, moveTo } from '@/features/workspace/summary/model';
import { t } from '@/i18n';

import { useSummaryGrid, WideProps } from './use-summary-grid';

export function SummaryGrid(props: WideProps) {
  const {
    entries,
    items,
    widgets,
    editing,
    onChange,
    dragId,
    setDragId,
    overId,
    setOverId,
    message,
    stopResize,
    byId,
    visible,
    announceMove,
    move,
    remove,
    size,
    startResize,
  } = useSummaryGrid(props);
  return (
    <>
      <ul
        data-homora="summary-grid"
        className="m-0 grid list-none grid-flow-row-dense auto-rows-[minmax(5rem,auto)] grid-cols-12 gap-4 p-0"
      >
        {entries.map((entry) => {
          const item = byId.get(entry.id);
          const widget = widgets.find((other) => other.id === entry.id);
          if (!item || !widget) return null;
          const height =
            !editing && entry.rows !== undefined ? Math.min(item.height, entry.rows) : item.height;
          const at = visible.indexOf(item);
          const limits = limitsOf(widget);
          return (
            <li
              key={entry.id}
              data-widget={entry.id}
              data-widget-type={entry.type}
              draggable={editing}
              onDragStart={(event) => {
                // The resize corner uses the pointer; it must not start a move.
                if (stopResize.current) return event.preventDefault();
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', String(entry.id));
                setDragId(entry.id);
              }}
              onDragEnd={() => {
                setDragId(null);
                setOverId(null);
              }}
              onDragOver={(event) => {
                if (dragId === null) return;
                event.preventDefault();
                setOverId(entry.id);
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragId !== null) {
                  const next = moveTo(items, dragId, entry.id);
                  onChange(next);
                  announceMove(
                    next,
                    dragId,
                    entries.find((other) => other.id === dragId)?.title ?? '',
                  );
                }
                setDragId(null);
                setOverId(null);
              }}
              style={
                {
                  '--w': item.width,
                  '--wm': mediumWidth(item.width),
                  '--h': editing ? height : `min(${height}, var(--content-rows, ${height}))`,
                } as CSSProperties
              }
              className={cn(
                'relative flex min-w-0 flex-col [grid-column:span_var(--wm)] [grid-row:span_var(--h)] lg:[grid-column:span_var(--w)]',
                !editing && '[&:has([data-homora=capacity-empty])]:hidden',
                // An outline takes no room, so arranging shows the widgets at their real size.
                editing &&
                  'cursor-grab rounded-xl outline-1 outline-offset-2 outline-primary/70 outline-dashed',
                dragId === entry.id && 'opacity-40',
                overId === entry.id && dragId !== entry.id && 'ring-2 ring-primary',
              )}
            >
              {editing && (
                <div className="absolute top-1.5 right-1.5 z-10 flex max-w-[calc(100%-0.75rem)] items-center gap-2 rounded-lg border bg-popover py-1 pr-1 pl-2 text-popover-foreground shadow-md">
                  <GripVertical
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  <span className="min-w-0 truncate text-xs font-medium">{entry.title}</span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    <span aria-hidden="true">
                      {item.width}×{item.height}
                    </span>
                    <span className="sr-only">
                      {t('summarygrid.size', { width: item.width, height: item.height })}
                    </span>
                  </span>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        className="pointer-coarse:size-11"
                        aria-label={t('summarygrid.menu', { name: entry.title })}
                      >
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                      <DropdownMenuItem
                        disabled={at <= 0}
                        onSelect={() => move(entry.id, entry.title, -1)}
                      >
                        {t('summarygrid.earlier')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={at >= visible.length - 1}
                        onSelect={() => move(entry.id, entry.title, 1)}
                      >
                        {t('summarygrid.later')}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {/* The menu stays open so a size can be reached in one visit. */}
                      <DropdownMenuItem
                        disabled={item.width >= 12}
                        onSelect={(event) => {
                          event.preventDefault();
                          size(entry.id, entry.title, item.width + 1, item.height);
                        }}
                      >
                        {t('summarygrid.wider')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={item.width <= limits.minWidth}
                        onSelect={(event) => {
                          event.preventDefault();
                          size(entry.id, entry.title, item.width - 1, item.height);
                        }}
                      >
                        {t('summarygrid.narrower')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={item.height >= 12}
                        onSelect={(event) => {
                          event.preventDefault();
                          size(entry.id, entry.title, item.width, item.height + 1);
                        }}
                      >
                        {t('summarygrid.taller')}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={item.height <= limits.minHeight}
                        onSelect={(event) => {
                          event.preventDefault();
                          size(entry.id, entry.title, item.width, item.height - 1);
                        }}
                      >
                        {t('summarygrid.shorter')}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {entry.onEdit && (
                        <DropdownMenuItem onSelect={entry.onEdit}>
                          {t('common.edit')}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem variant="destructive" onSelect={() => remove(entry)}>
                        {t('common.remove')}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )}
              <CellBody editing={editing} fit={entry.fit} label={entry.title}>
                {entry.node}
              </CellBody>
              {editing && (
                <Button
                  variant="default"
                  type="button"
                  // Keyboard and touch resize from the menu; this corner is for pointers.
                  tabIndex={-1}
                  aria-label={t('summarygrid.resize', { name: entry.title })}
                  onPointerDown={(event) => startResize(event, item)}
                  className="h-auto p-0 whitespace-normal font-normal absolute right-0 bottom-0 grid size-7 cursor-nwse-resize touch-none place-items-center rounded-tl-md bg-primary text-primary-foreground"
                >
                  <Scaling aria-hidden="true" className="size-4 rotate-90" />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="sr-only">
        {message}
      </p>
    </>
  );
}

/**
 * The content of a cell. When it does not fit it scrolls, and then can be focused so the keyboard
 * reaches the rest. While arranging it takes no input.
 */
function CellBody({
  editing,
  fit = false,
  label,
  children,
}: {
  editing: boolean;
  fit?: boolean;
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  /** Something is still below the visible part, and the edge fades to say so. */
  const [more, setMore] = useState(false);
  const check = useCallback(() => {
    const node = ref.current;
    if (!node) return;
    setOverflows(node.scrollHeight > node.clientHeight + 1);
    setMore(node.scrollHeight - node.scrollTop > node.clientHeight + 1);
  }, []);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver !== 'function') return;
    // Watch the natural height separately from the scroll viewport. A widget can
    // release rows while reading, without changing its saved size in the editor.
    const cell = node.parentElement;
    const content = node.firstElementChild;
    const observer = new ResizeObserver(() => {
      if (cell && content && !editing && !fit) {
        const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
        // A 5rem track plus a 1rem gap, except below the last track.
        const rows = Math.ceil((content.getBoundingClientRect().height + rem) / (6 * rem));
        cell.style.setProperty('--content-rows', String(Math.max(1, rows)));
      }
      check();
    });
    observer.observe(node);
    for (const child of node.children) observer.observe(child);
    check();
    return () => {
      observer.disconnect();
      cell?.style.removeProperty('--content-rows');
    };
  }, [editing, fit, check]);
  return (
    <div
      ref={ref}
      inert={editing}
      onScroll={check}
      {...(overflows && !editing ? { tabIndex: 0, role: 'group', 'aria-label': label } : {})}
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-4 overflow-auto rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring [&>*]:shrink-0',
        // Size containment and fill: fixed-height scrollable widgets fill their cell without
        // stretching auto-fit stacked cards (like Slow right now) into empty space.
        !fit && '[contain:size]',
        editing && !fit && '[&>*:last-child]:grow',
        editing && 'opacity-60',
        more && '[mask-image:linear-gradient(to_bottom,black_calc(100%-2.5rem),transparent)]',
      )}
    >
      {fit || editing ? children : <div className="flex flex-col gap-4">{children}</div>}
    </div>
  );
}

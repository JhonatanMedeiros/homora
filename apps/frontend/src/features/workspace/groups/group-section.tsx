import { useRef, type DragEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { t } from '@/i18n/index';
import { cn } from '@homora/ui/lib/utils';
import { Button } from '@homora/ui/button';
import { Separator } from '@homora/ui/separator';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@homora/ui/context-menu';
import { useGroupCollapse } from '@/features/workspace/organize/index';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@homora/ui/dropdown-menu';

type Props = {
  category: string;
  count: number;
  organizing: boolean;
  list?: boolean;
  /** Dense tiles: more columns than cards, tighter gaps. */
  compact?: boolean;
  /** Status grid: as many small cells as fit, whatever the saved column count. */
  grid?: boolean;
  /** Down or slow services in the group, named in the heading so a collapsed group still says so. */
  attention?: number;
  /** Collapses the group on its own (no saved preference); the person can still open it. */
  autoCollapse?: boolean;
  /** Changes each time something inside the group must be shown; expands the group without saving. */
  revealSignal?: number;
  /** Present only for registered groups (can be renamed and removed). */
  canEdit: boolean;
  canRemove: boolean;
  groupId?: number;
  /** Custom column count for the group; null or omitted falls back to automatic responsive grid. */
  columns?: number | null;
  onColumns?: (columns: number | null) => void;
  /** Pages the group can be on; the menu offers them when there is more than one. */
  pages?: { id: number; name: string }[];
  pageId?: number;
  onPage?: (pageId: number) => void;
  onRename: () => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  /** While a service is dragged, an empty group becomes a drop zone. */
  emptyDrop?: {
    active: boolean;
    over: boolean;
    onOver: () => void;
    onLeave: () => void;
    onDrop: () => void;
  };
  children: ReactNode;
};

/** Group column choices offered in the menu; larger saved values are shown and applied as 3. */
const MAX_COLUMNS = 3;
/** Complete utility classes (Tailwind must see exact tokens): small screens constrain to 1 or 2 columns. */
const COLUMN_CLASSES: Record<number, string> = {
  1: 'grid grid-cols-1 gap-3',
  2: 'grid grid-cols-1 gap-3 sm:grid-cols-2',
  3: 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3',
};
/** Rows are tighter than cards, so the same counts use a smaller gap. */
const ROW_COLUMN_CLASSES: Record<number, string> = {
  1: 'grid grid-cols-1 gap-1.5',
  2: 'grid grid-cols-1 gap-1.5 sm:grid-cols-2',
  3: 'grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3',
};
/** Dense tiles keep the same counts as cards with a tighter gap. */
const TILE_COLUMN_CLASSES: Record<number, string> = {
  1: 'grid grid-cols-1 gap-2',
  2: 'grid grid-cols-1 gap-2 sm:grid-cols-2',
  3: 'grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3',
};
const effectiveColumns = (columns?: number | null) =>
  columns ? Math.min(Math.max(Math.trunc(columns), 1), MAX_COLUMNS) : null;

export function GroupSection({
  category,
  count,
  organizing,
  list = false,
  compact = false,
  grid = false,
  attention = 0,
  autoCollapse = false,
  revealSignal,
  canEdit,
  canRemove,
  groupId,
  columns,
  onColumns,
  pages,
  pageId,
  onPage,
  onRename,
  onRemove,
  onMove,
  emptyDrop,
  children,
}: Props) {
  const titleId = `group:${category}`;
  // After Rename the name field takes focus, so the menu must not give it back to its button.
  const keepFocus = useRef(false);
  // Organize mode shows rows even when the saved view is cards; management lists one row per line.
  const rowLayout = list || organizing;
  const cols = effectiveColumns(columns);
  const statusGrid = grid && !rowLayout;
  const gridClass = statusGrid
    ? 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-1.5'
    : cols
      ? (rowLayout ? ROW_COLUMN_CLASSES : compact ? TILE_COLUMN_CLASSES : COLUMN_CLASSES)[cols]
      : rowLayout
        ? 'grid grid-cols-1 gap-1.5 lg:grid-cols-2'
        : compact
          ? 'grid grid-cols-1 gap-2 @md:grid-cols-2 @3xl:grid-cols-3'
          : 'grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3';
  const { collapsed, toggleCollapsed } = useGroupCollapse(category, revealSignal, autoCollapse);
  return (
    <section
      aria-labelledby={titleId}
      data-group={category}
      className="@container flex flex-col gap-3"
    >
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <h2
              id={titleId}
              data-homora="group-title"
              className="flex min-w-0 items-center gap-2 text-sm font-medium text-muted-foreground"
            >
              <span className="break-words">{category}</span>
              <span className="font-mono text-xs font-normal text-muted-foreground tabular-nums">
                <span className="sr-only">{t('group.services')}</span>
                {count}
              </span>
              {attention > 0 && (
                <span className="text-xs font-normal text-destructive">
                  {t('group.attention', { count: attention })}
                </span>
              )}
            </h2>
            <Separator className="min-w-8 flex-1" />
            {!organizing && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t(collapsed ? 'group.expand' : 'group.collapse', { name: category })}
                aria-expanded={!collapsed}
                aria-controls={`${titleId}:content`}
                onClick={toggleCollapsed}
              >
                <ChevronDown
                  className={cn('transition-transform duration-200', collapsed && '-rotate-90')}
                />
              </Button>
            )}
            {organizing && (
              <div className="flex items-center gap-0.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="pointer-coarse:size-11"
                  aria-label={t('group.moveUp', { name: category })}
                  onClick={() => onMove(-1)}
                >
                  <ArrowUp />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="pointer-coarse:size-11"
                  aria-label={t('group.moveDown', { name: category })}
                  onClick={() => onMove(1)}
                >
                  <ArrowDown />
                </Button>
                {canEdit && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="pointer-coarse:size-11"
                        data-group-edit={groupId}
                        aria-label={t('group.menu', { name: category })}
                      >
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className="w-52"
                      onCloseAutoFocus={(event) => {
                        if (keepFocus.current) {
                          event.preventDefault();
                          keepFocus.current = false;
                          document.querySelector<HTMLElement>('#rename-group')?.focus();
                        }
                      }}
                    >
                      {onColumns && (
                        <>
                          <DropdownMenuLabel>{t('group.columnsOnHome')}</DropdownMenuLabel>
                          <DropdownMenuRadioGroup
                            value={String(effectiveColumns(columns) ?? 'auto')}
                            onValueChange={(value) =>
                              onColumns(value === 'auto' ? null : Number(value))
                            }
                          >
                            <DropdownMenuRadioItem value="auto">
                              {t('group.columnsAuto')}
                            </DropdownMenuRadioItem>
                            {[1, 2, 3].map((columnCount) => (
                              <DropdownMenuRadioItem key={columnCount} value={String(columnCount)}>
                                {t('group.columnsCount', { count: columnCount })}
                              </DropdownMenuRadioItem>
                            ))}
                          </DropdownMenuRadioGroup>
                          <DropdownMenuSeparator />
                        </>
                      )}
                      {onPage && pages && pages.length > 1 && (
                        <>
                          <DropdownMenuLabel>{t('pages.moveGroupTo')}</DropdownMenuLabel>
                          <DropdownMenuRadioGroup
                            value={String(pageId ?? '')}
                            onValueChange={(value) => onPage(Number(value))}
                          >
                            {pages.map((page) => (
                              <DropdownMenuRadioItem key={page.id} value={String(page.id)}>
                                {page.name}
                              </DropdownMenuRadioItem>
                            ))}
                          </DropdownMenuRadioGroup>
                          <DropdownMenuSeparator />
                        </>
                      )}
                      <DropdownMenuItem
                        onSelect={() => {
                          keepFocus.current = true;
                          onRename();
                        }}
                      >
                        {t('common.rename')}
                      </DropdownMenuItem>
                      {canRemove && (
                        <DropdownMenuItem variant="destructive" onSelect={onRemove}>
                          {t('common.remove')}
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            )}
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent
          aria-label={category}
          onCloseAutoFocus={(event) => {
            if (keepFocus.current) {
              event.preventDefault();
              keepFocus.current = false;
              document.querySelector<HTMLElement>('#rename-group')?.focus();
            }
          }}
        >
          <ContextMenuItem onSelect={() => onMove(-1)}>
            <ArrowUp aria-hidden="true" />
            {t('group.moveUp', { name: category })}
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => onMove(1)}>
            <ArrowDown aria-hidden="true" />
            {t('group.moveDown', { name: category })}
          </ContextMenuItem>
          {canEdit && (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem
                onSelect={() => {
                  keepFocus.current = true;
                  onRename();
                }}
              >
                <Pencil aria-hidden="true" />
                {t('common.rename')}
              </ContextMenuItem>
              {canRemove && (
                <ContextMenuItem variant="destructive" onSelect={onRemove}>
                  <Trash2 aria-hidden="true" />
                  {t('common.remove')}
                </ContextMenuItem>
              )}
            </>
          )}
        </ContextMenuContent>
      </ContextMenu>
      {(!collapsed || organizing) && (
        <div id={`${titleId}:content`} className="motion-group flex flex-col gap-3">
          {count === 0 && (
            <p
              data-group-drop={emptyDrop?.active ? '' : undefined}
              className={cn(
                'text-sm text-muted-foreground',
                emptyDrop?.active &&
                  'rounded-lg border border-dashed px-3 py-4 text-center transition-colors',
                emptyDrop?.over && 'border-primary bg-primary/10 text-foreground',
              )}
              onDragOver={(event: DragEvent) => {
                if (!emptyDrop?.active) return;
                event.preventDefault();
                emptyDrop.onOver();
              }}
              onDragLeave={() => emptyDrop?.onLeave()}
              onDrop={(event: DragEvent) => {
                if (!emptyDrop?.active) return;
                event.preventDefault();
                emptyDrop.onDrop();
              }}
            >
              {emptyDrop?.active ? t('group.dropHere') : t('group.empty')}
            </p>
          )}
          <ul
            data-homora="service-grid"
            data-organizing={organizing || undefined}
            className={gridClass}
          >
            {children}
          </ul>
        </div>
      )}
    </section>
  );
}

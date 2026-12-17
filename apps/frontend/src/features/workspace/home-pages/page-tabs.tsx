import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type WheelEvent,
} from 'react';
import { List } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { ButtonGroup, ButtonGroupSeparator } from '@homora/ui/button-group';
import { cn } from '@homora/ui/lib/utils';
import { PageCreateButton } from './page-create-button';
import { PageListDialog } from './page-list-dialog';
import { PageTabMenu } from './page-tab-menu';
import { usePageLook } from './page-look';
import type { PageRow } from './use-pages';
import { t } from '@/i18n';

type Props = {
  pages: PageRow[];
  activeId: number;
  onSelect: (id: number) => void;
  /** Services on a page, and how many of them are down. */
  counts: (pageId: number) => { total: number; down: number };
  /** Called after a page is created, renamed, moved, or deleted from the bar. */
  onChanged?: () => unknown | Promise<unknown>;
  /** Optional custom menu for the selected page when `onChanged` is not used. */
  menu?: ReactNode;
};

/**
 * The pages of the Home as a bar of tabs under the header: 36px tall (44px on touch), swipeable,
 * each with its counter. The list button opens every page at once, with search and the page
 * actions, so the bar never needs scroll arrows.
 */
export function PageTabs({ pages, activeId, onSelect, counts, onChanged, menu }: Props) {
  const listRef = useRef<HTMLElement>(null);
  const [listOpen, setListOpen] = useState(false);
  const [edge, setEdge] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  const { tone } = usePageLook(activeId);
  const syncOverflow = useCallback(() => {
    const node = listRef.current;
    if (!node) return;
    const left = node.scrollLeft > 1;
    const right = node.scrollLeft + node.clientWidth < node.scrollWidth - 1;
    setEdge((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  useEffect(() => {
    const node = listRef.current;
    syncOverflow();
    // A new tab changes the scroll width without resizing the bar itself.
    if (node && node.querySelectorAll('[data-page-tab]').length !== pages.length) syncOverflow();
    if (!node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncOverflow);
    observer.observe(node);
    return () => observer.disconnect();
  }, [pages.length, syncOverflow]);

  function onTabListKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const tabs = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-page-tab]'),
    );
    const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0 || tabs.length < 2) return;
    event.preventDefault();
    const nextIndex =
      event.key === 'ArrowRight'
        ? (current + 1) % tabs.length
        : (current - 1 + tabs.length) % tabs.length;
    const nextTab = tabs[nextIndex];
    const nextPage = pages[nextIndex];
    if (nextTab && nextPage) {
      nextTab.focus();
      onSelect(nextPage.id);
    }
  }

  function onTabListWheel(event: WheelEvent<HTMLElement>) {
    const node = listRef.current;
    if (!node || node.scrollWidth <= node.clientWidth) return;
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      event.preventDefault();
      node.scrollLeft += event.deltaY;
    }
  }

  const scrollToPage = useCallback((id: number) => {
    const target = listRef.current?.querySelector<HTMLElement>(`[data-page-id="${id}"]`);
    target?.scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToPage(activeId);
  }, [activeId, scrollToPage]);

  const overflowMask =
    edge.left && edge.right
      ? 'mask-[linear-gradient(to_right,transparent,black_20px,black_calc(100%-20px),transparent)]'
      : edge.left
        ? 'mask-[linear-gradient(to_right,transparent,black_20px)]'
        : edge.right
          ? 'mask-[linear-gradient(to_right,black_calc(100%-20px),transparent)]'
          : undefined;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1">
      <nav
        ref={listRef}
        aria-label={t('pages.tabs')}
        data-homora="page-tabs"
        onScroll={syncOverflow}
        onWheel={onTabListWheel}
        onKeyDown={onTabListKeyDown}
        className={cn(
          'flex min-w-0 items-center gap-1 overflow-x-auto overscroll-x-contain p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
          overflowMask,
        )}
      >
        {pages.map((page, index) => {
          const { total, down } = counts(page.id);
          const active = page.id === activeId;
          const label = (
            <>
              <PageSymbol id={page.id} />
              {page.name}
              <small
                className={cn(
                  'rounded-full px-1.5 font-mono text-xs',
                  active
                    ? 'bg-sidebar-primary/10 text-accent-text'
                    : 'bg-sidebar-accent text-sidebar-foreground/80',
                )}
              >
                {total}
              </small>
              {down > 0 && (
                <small className="rounded-full bg-destructive px-1.5 font-mono text-xs text-white dark:text-background">
                  {t('pages.down', { count: down })}
                </small>
              )}
            </>
          );
          const tabButton = (
            <Button
              key={page.id}
              data-page-id={active && onChanged ? undefined : page.id}
              type="button"
              data-page-tab=""
              data-page-tone={active ? tone : undefined}
              variant="ghost"
              aria-current={active ? 'page' : undefined}
              title={index < 9 ? `${page.name} (${index + 1})` : page.name}
              className={
                active
                  ? 'h-9 shrink-0 cursor-pointer gap-2 rounded-lg bg-sidebar-primary/15 px-3.5 text-sm text-accent-text shadow-[inset_0_-2px_0_var(--sidebar-primary)] hover:bg-sidebar-primary/25 hover:text-accent-text pointer-coarse:h-11'
                  : 'h-9 shrink-0 cursor-pointer gap-2 rounded-lg px-3.5 text-sm text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground pointer-coarse:h-11'
              }
              onClick={(event) => {
                onSelect(page.id);
                event.currentTarget.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
              }}
            >
              {label}
            </Button>
          );

          if (active && onChanged) {
            return (
              <ButtonGroup
                data-page-tone={tone}
                key={page.id}
                data-page-id={page.id}
                className="shrink-0"
              >
                {tabButton}
                <ButtonGroupSeparator className="bg-sidebar-primary/25" />
                <PageTabMenu
                  page={page}
                  pages={pages}
                  onChanged={onChanged}
                  triggerClassName="h-9 w-8 cursor-pointer rounded-lg bg-sidebar-primary/15 px-0 text-accent-text shadow-[inset_0_-2px_0_var(--sidebar-primary)] hover:bg-sidebar-primary/25 hover:text-accent-text pointer-coarse:h-11 pointer-coarse:w-11"
                />
              </ButtonGroup>
            );
          }

          return tabButton;
        })}
      </nav>
      {onChanged && <PageCreateButton pages={pages} onChanged={onChanged} onCreated={onSelect} />}
      {pages.length > 1 && (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('pages.all')}
            title={t('pages.all')}
            aria-haspopup="dialog"
            className="ml-auto size-9 shrink-0 cursor-pointer text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground pointer-coarse:size-11"
            onClick={() => setListOpen(true)}
          >
            <List aria-hidden="true" />
          </Button>
          <PageListDialog
            open={listOpen}
            onOpenChange={setListOpen}
            pages={pages}
            activeId={activeId}
            counts={counts}
            onSelect={(id) => {
              onSelect(id);
              scrollToPage(id);
            }}
            onChanged={onChanged}
          />
        </>
      )}
      {menu}
    </div>
  );
}

function PageSymbol({ id }: { id: number }) {
  const { Icon } = usePageLook(id);
  return Icon ? <Icon aria-hidden="true" /> : null;
}

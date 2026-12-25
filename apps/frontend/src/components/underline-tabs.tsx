import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@homora/ui/button';
import { Link } from 'react-router';
import { cn } from '@homora/ui/lib/utils';
import { useSlidingIndicator } from '@/hooks/use-sliding-indicator';

export type UnderlineTabItem<T extends string = string> = {
  id: T;
  label: string;
  /** Route path for link tabs; omit for button-controlled tabs. */
  to?: string;
  count?: number;
  badge?: ReactNode;
};

type Props<T extends string> = {
  /** Accessible name for the `<nav>` landmark; omit when already wrapped in a parent `<nav>`. */
  label?: string;
  items: UnderlineTabItem<T>[];
  active: T;
  onSelect?: (id: T) => void;
  /** Optional right-aligned actions sitting on the same baseline as the tabs. */
  actions?: ReactNode;
  className?: string;
};

const TAB_BASE =
  'inline-flex min-h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11';

const TAB_ACTIVE = 'border-primary text-foreground';

const maskClass = (left: boolean, right: boolean) => {
  if (left && right)
    return '[mask-image:linear-gradient(to_right,transparent,black_1.5rem,black_calc(100%-1.5rem),transparent)]';
  if (left) return '[mask-image:linear-gradient(to_right,transparent,black_1.5rem)]';
  if (right) return '[mask-image:linear-gradient(to_right,black_calc(100%-1.5rem),transparent)]';
  return '';
};

/**
 * Canonical page-level horizontal tabs: one scrollable row with a 2px ember active underline.
 * Fades overflowing edges so hidden tabs stay discoverable on narrow viewports.
 */
export function UnderlineTabs<T extends string>({
  label,
  items,
  active,
  onSelect,
  actions,
  className,
}: Props<T>) {
  const isButtonMode = items.every((item) => !item.to);
  const Wrapper = label ? 'nav' : 'div';
  const scroller = useRef<HTMLDivElement>(null);
  const indicator = useSlidingIndicator(scroller, active);
  const [edges, setEdges] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const node = scroller.current;
    if (!node) return;
    const left = node.scrollLeft > 1;
    const right = node.scrollLeft + node.clientWidth < node.scrollWidth - 1;
    setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);
  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    for (const child of node.children) observer.observe(child);
    return () => observer.disconnect();
  }, [measure]);
  const activeStyle = indicator ? 'text-foreground' : TAB_ACTIVE;
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-3 border-b', className)}>
      <Wrapper aria-label={label} className="min-w-0 flex-1">
        <div
          ref={scroller}
          role={isButtonMode ? 'tablist' : undefined}
          onScroll={measure}
          className={cn(
            // The overlap with the border belongs here: on a tab it would scroll vertically by 1 px.
            'relative -mb-px flex flex-nowrap gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            maskClass(edges.left, edges.right),
          )}
        >
          {items.map((item) => {
            const current = item.id === active;
            const content = (
              <>
                <span>{item.label}</span>
                {item.badge}
                {item.count !== undefined && (
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {item.count}
                  </span>
                )}
              </>
            );
            if (item.to) {
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  aria-current={current ? 'page' : undefined}
                  className={cn(TAB_BASE, current && activeStyle)}
                >
                  {content}
                </Link>
              );
            }
            return (
              <Button
                variant="ghost"
                key={item.id}
                type="button"
                role="tab"
                aria-selected={current}
                onClick={() => onSelect?.(item.id)}
                className={cn(
                  'h-auto p-0 whitespace-normal font-normal',
                  TAB_BASE,
                  'cursor-pointer',
                  current && activeStyle,
                )}
              >
                {content}
              </Button>
            );
          })}
          {indicator && (
            <span
              aria-hidden="true"
              data-homora="tab-indicator"
              className={cn(
                'pointer-events-none absolute bottom-0 left-0 h-0.5 bg-primary',
                indicator.animate &&
                  'transition-[transform,width] duration-200 ease-[var(--ease-out-expo)]',
              )}
              style={{
                width: `${indicator.width}px`,
                transform: `translateX(${indicator.left}px)`,
              }}
            />
          )}
        </div>
      </Wrapper>
      {actions ? <div className="mb-1.5 flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

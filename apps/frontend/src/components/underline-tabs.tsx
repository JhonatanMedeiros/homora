import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@homora/ui/lib/utils';

export type UnderlineTabItem<T extends string = string> = {
  id: T;
  label: string;
  /** Route path for link tabs; omit for button-controlled tabs. */
  to?: string;
  count?: number;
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
  '-mb-px inline-flex min-h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11 pointer-coarse:min-w-11';

const TAB_ACTIVE = 'border-primary text-foreground';

/**
 * Canonical page-level horizontal tabs: one scrollable row with a 2px ember active underline.
 * Used across management screens so sub-navigation stays consistent and never wraps into walls.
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
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-3 border-b', className)}>
      <Wrapper aria-label={label} className="min-w-0 flex-1">
        <div
          role={isButtonMode ? 'tablist' : undefined}
          className="flex flex-nowrap gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => {
            const current = item.id === active;
            const content = (
              <>
                <span>{item.label}</span>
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
                  className={cn(TAB_BASE, current && TAB_ACTIVE)}
                >
                  {content}
                </Link>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={current}
                onClick={() => onSelect?.(item.id)}
                className={cn(TAB_BASE, 'cursor-pointer', current && TAB_ACTIVE)}
              >
                {content}
              </button>
            );
          })}
        </div>
      </Wrapper>
      {actions ? <div className="mb-1.5 flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}

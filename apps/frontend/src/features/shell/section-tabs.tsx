import { useRef } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { useSlidingIndicator } from '@/hooks/use-sliding-indicator';
import { navPath, type NavId, type NavItem, type Tab } from './app-nav';
import { t, type MessageKey } from '@/i18n';

type Props = {
  active: Tab;
  label: MessageKey;
  items: NavItem[];
  onNavigate: (id: NavId) => void;
  /** Scroll horizontally in a single crisp row on narrow screens. */
  scrollable?: boolean;
};

/**
 * Hub sub-sections in the top header (e.g., Monitoring or Infrastructure tools).
 * Each item is a real link with `aria-current="page"`.
 */
export function SectionTabs({ active, label, items, onNavigate, scrollable }: Props) {
  const listRef = useRef<HTMLUListElement>(null);
  const indicator = useSlidingIndicator(listRef, active, '[aria-current="page"]');
  return (
    <nav aria-label={t(label)} data-homora="section-tabs" className="min-w-0">
      <ul
        ref={listRef}
        className={cn(
          'relative m-0 flex list-none gap-0.5 p-0 2xl:gap-1',
          scrollable &&
            'flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        )}
      >
        {indicator && (
          <li
            aria-hidden="true"
            data-homora="section-tab-indicator"
            className={cn(
              'pointer-events-none absolute inset-y-0 left-0 rounded-md bg-sidebar-accent',
              indicator.animate &&
                'transition-[transform,width] duration-200 ease-[var(--ease-out-expo)]',
            )}
            style={{
              width: `${indicator.width}px`,
              transform: `translateX(${indicator.left}px)`,
            }}
          />
        )}
        {items.map((item) => (
          <li key={item.id} className="relative z-10 shrink-0">
            <a
              href={navPath(item.id)}
              aria-current={active === item.id ? 'page' : undefined}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                event.preventDefault();
                onNavigate(item.id);
              }}
              className={cn(
                'flex min-h-9 items-center justify-center rounded-md px-2 text-sm font-medium whitespace-nowrap text-sidebar-foreground/70 outline-none transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:text-sidebar-accent-foreground 2xl:px-2.5 pointer-coarse:min-h-11',
                !indicator && 'aria-[current=page]:bg-sidebar-accent',
              )}
            >
              <span>{item.id === 'alerts' ? t('nav.alertsShort') : t(item.label)}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

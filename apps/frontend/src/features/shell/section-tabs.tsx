import { cn } from '@homora/ui/lib/utils';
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
 * Hub sub-sections in the top header (e.g., Summary / Services / Maintenance, or Monitoring tools).
 * Each item is a real link with `aria-current="page"`.
 */
export function SectionTabs({ active, label, items, onNavigate, scrollable }: Props) {
  return (
    <nav aria-label={t(label)} data-homora="section-tabs" className="min-w-0">
      <ul
        className={cn(
          'm-0 flex list-none gap-1 p-0',
          scrollable &&
            'flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        )}
      >
        {items.map((item) => (
          <li key={item.id} className="shrink-0">
            <a
              href={navPath(item.id)}
              aria-current={active === item.id ? 'page' : undefined}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                event.preventDefault();
                onNavigate(item.id);
              }}
              className="flex min-h-9 items-center justify-center rounded-md px-2.5 text-sm font-medium whitespace-nowrap text-sidebar-foreground/70 outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-sidebar-accent aria-[current=page]:text-sidebar-accent-foreground pointer-coarse:min-h-11"
            >
              <span>
                {item.id === 'home'
                  ? t('nav.summary')
                  : item.id === 'alerts'
                    ? t('nav.alertsShort')
                    : t(item.label)}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

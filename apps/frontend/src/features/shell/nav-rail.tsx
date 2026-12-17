import { useState, type ReactNode } from 'react';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Separator } from '@homora/ui/separator';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@homora/ui/tooltip';
import { cn } from '@homora/ui/lib/utils';
import { BrandMark } from '@/components/brand-mark';
import { ThemeToggle } from '@/components/theme-toggle';
import { t } from '@/i18n';
import {
  sidebarOpsHubs,
  sidebarPrimaryHubs,
  sidebarSettingsHub,
  type NavId,
  type SidebarHub,
} from './app-nav';

const STORAGE_KEY = 'homora-sidebar-collapsed';

function readCollapsed(): boolean {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved !== null) return saved === '1';
  } catch {
    // ignore storage errors
  }
  return typeof window !== 'undefined' && window.innerWidth < 1024;
}

type Props = {
  active: NavId;
  onNavigate: (id: NavId) => void;
  /** Agent proposals waiting for review. */
  pending: number;
  /** Render the account trigger for the current sidebar width. */
  renderAccount: (expanded: boolean) => ReactNode;
};

function HubButton({
  hub,
  current,
  waiting,
  collapsed,
  onNavigate,
}: {
  hub: SidebarHub;
  current: boolean;
  waiting: number;
  collapsed: boolean;
  onNavigate: (id: NavId) => void;
}) {
  const label = t(hub.label);
  const ariaLabel =
    waiting === 0
      ? label
      : `${label}, ${waiting === 1 ? t('nav.pending.one') : t('nav.pending.other', { count: waiting })}`;

  const button = (
    <Button
      type="button"
      variant="ghost"
      size={collapsed ? 'icon' : 'default'}
      aria-label={ariaLabel}
      aria-current={current ? 'page' : undefined}
      onClick={() => onNavigate(hub.target)}
      className={cn(
        'relative shrink-0 text-sidebar-foreground/72 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        'aria-[current=page]:bg-primary/20 aria-[current=page]:font-semibold aria-[current=page]:text-accent-text',
        collapsed
          ? 'size-10 justify-center [&_svg]:size-5'
          : 'h-9 w-full justify-start gap-2.5 px-2.5 font-medium [&_svg]:size-4.5',
      )}
    >
      <hub.icon aria-hidden="true" />
      {!collapsed && <span className="truncate text-sm">{label}</span>}
      {waiting > 0 && (
        <span
          aria-hidden="true"
          className={cn(
            'min-w-4.5 rounded-full bg-primary px-1.5 text-center font-mono text-[11px] leading-4.5 font-semibold text-primary-foreground tabular-nums',
            collapsed ? 'absolute top-0.5 right-0.5' : 'ml-auto',
          )}
        >
          {waiting > 99 ? '99+' : waiting}
        </span>
      )}
    </Button>
  );

  if (!collapsed) return button;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Collapsible desktop sidebar: 6 focused hubs in clear groups plus Settings at the end.
 * Expanded with labels on wide screens, collapsible to a clean icon rail.
 */
export function NavRail({ active, onNavigate, pending, renderAccount }: Props) {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const toggle = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const renderHub = (hub: SidebarHub) => (
    <HubButton
      key={hub.id}
      hub={hub}
      current={hub.matches.includes(active)}
      waiting={hub.id === 'agents' ? pending : 0}
      collapsed={collapsed}
      onNavigate={onNavigate}
    />
  );

  return (
    <TooltipProvider delayDuration={200}>
      <div
        data-homora="nav-rail"
        data-collapsed={collapsed ? 'true' : 'false'}
        className={cn(
          'hidden shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 md:block',
          collapsed ? 'w-16' : 'w-56',
        )}
      >
        <div className="sticky top-0 z-10 flex h-svh flex-col">
          <div
            className={cn(
              'flex h-16 shrink-0 items-center',
              collapsed ? 'justify-center px-2' : 'justify-between gap-2 px-3.5',
            )}
          >
            <BrandMark
              iconOnly={collapsed}
              onNavigate={() => onNavigate('home')}
              className={collapsed ? 'size-10 justify-center' : 'px-1'}
            />
            {!collapsed && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={toggle}
                aria-label={t('nav.sidebarCollapse')}
                title={t('nav.sidebarCollapse')}
                className="text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                <PanelLeftClose className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
          <nav
            aria-label={t('nav.main')}
            className={cn(
              'flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto py-2',
              collapsed ? 'items-center px-2' : 'px-3',
            )}
          >
            {sidebarPrimaryHubs.map((hub) => renderHub(hub))}
            <Separator className="my-2 bg-sidebar-border/80" />
            {sidebarOpsHubs.map((hub) => renderHub(hub))}
            <div className="mt-auto pt-2">{renderHub(sidebarSettingsHub)}</div>
          </nav>
          <div
            className={cn(
              'flex shrink-0 border-t border-sidebar-border/80',
              collapsed ? 'flex-col items-center gap-1 p-2' : 'items-center gap-1 px-3 py-2.5',
            )}
          >
            {collapsed && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={toggle}
                    aria-label={t('nav.sidebarExpand')}
                    className="size-10 text-sidebar-foreground/65 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  >
                    <PanelLeftOpen className="size-4.5" aria-hidden="true" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right" sideOffset={8}>
                  {t('nav.sidebarExpand')}
                </TooltipContent>
              </Tooltip>
            )}
            {renderAccount(!collapsed)}
            <ThemeToggle className="size-10 shrink-0 text-sidebar-foreground/65 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" />
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}

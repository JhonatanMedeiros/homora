import type { ReactNode } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { useShellEntrance } from './entrance';
import { SkipLink } from './skip-link';
import { AppHeader } from './app-header';
import { AccountMenu } from './account/index';
import { NavRail } from './nav-rail';
import { MobileTabs } from './mobile-tabs';
import { isHomeSection, navItems, type NavId, type Tab } from './app-nav';
import { usePendingProposals } from '@/features/agents/use-pending-proposals';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Profile } from '@/features/settings/account/index';
import { t } from '@/i18n';

type Props = {
  tab: Tab;
  /** Where the person is in the navigation; differs from `tab` only for the map. */
  active: NavId;
  onNavigate: (id: NavId) => void;
  onTvMode: () => void;
  onNewService: () => void;
  onLogout: () => void;
  onOpenPalette: () => void;
  profile: Profile | null;
  /** The alerts bell, when the dashboard has data to count. */
  alerts?: ReactNode;
  /** The Home's page switcher, shown under the top bar when multiple pages exist. */
  pagesNav?: ReactNode;
  /** The page's heading for screen readers, when the page shows none of its own. */
  title?: string;
  /** A single service page: the Home tabs give way to its own breadcrumb. */
  detail?: boolean;
  children: ReactNode;
};

/**
 * The frame of the signed-in app: a collapsible sidebar on wide screens, a top bar everywhere, and
 * a bottom bar on phones. Every section lives inside it.
 */
export function AppShell({
  tab,
  active,
  onNavigate,
  onTvMode,
  onNewService,
  onLogout,
  onOpenPalette,
  profile,
  alerts,
  pagesNav,
  title,
  detail,
  children,
}: Props) {
  const entrance = useShellEntrance();
  const mobile = useIsMobile();
  const pending = usePendingProposals(tab, true);
  const wide = isHomeSection(tab);
  const current =
    tab === 'account' ? t('nav.account') : t(navItems.find((item) => item.id === active)!.label);
  const width = wide ? 'max-w-[100rem]' : 'max-w-6xl';
  const account = (placement: 'rail' | 'header', expanded = false) => (
    <AccountMenu
      profile={profile}
      placement={placement}
      expanded={expanded}
      onAccount={() => onNavigate('account')}
      onTvMode={onTvMode}
      onLogout={onLogout}
    />
  );
  return (
    <div
      className="flex min-h-svh"
      data-enter={entrance.frame ? '' : undefined}
      data-light={entrance.light ? '' : undefined}
    >
      <SkipLink home={tab === 'home' || (tab === 'services' && !detail)} />
      <NavRail
        active={active}
        onNavigate={onNavigate}
        pending={pending}
        renderAccount={(expanded) => (mobile ? null : account('rail', expanded))}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader
          tab={tab}
          mobile={mobile}
          detail={detail}
          current={current}
          alerts={alerts}
          pagesNav={pagesNav}
          account={account('header')}
          onNavigate={onNavigate}
          onNewService={onNewService}
          onOpenPalette={onOpenPalette}
        />
        <main
          id="content"
          tabIndex={-1}
          className={cn(
            'mx-auto flex w-full min-w-0 flex-1 flex-col gap-6 px-4 py-5 pb-28 md:px-6 md:py-7 md:pb-10',
            width,
          )}
        >
          {title && <h1 className="sr-only">{title}</h1>}
          <div key={tab} className="motion-panel flex min-w-0 flex-col gap-6">
            {children}
          </div>
        </main>
      </div>
      <MobileTabs
        active={active}
        onNavigate={onNavigate}
        onNewService={onNewService}
        pending={pending}
      />
    </div>
  );
}

import type { ReactNode } from 'react';
import { Plus, Search } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Kbd } from '@homora/ui/kbd';
import { BrandMark } from '@/components/brand-mark';
import { HeaderStatusSlot } from '@/components/header-status-slot';
import { t } from '@/i18n';
import { headerSectionsFor, type NavId, type Tab } from './app-nav';
import { RunningNowPill } from './running-now-pill';
import { SectionTabs } from './section-tabs';

/** The top bar: hub sections or breadcrumb, command palette, status, alerts and New service. */
export function AppHeader({
  tab,
  mobile,
  detail,
  current,
  alerts,
  pagesNav,
  account,
  onNavigate,
  onNewService,
  onOpenPalette,
}: {
  tab: Tab;
  mobile: boolean;
  /** A single service detail page shows a breadcrumb instead of hub tabs. */
  detail?: boolean;
  current: string;
  alerts?: ReactNode;
  pagesNav?: ReactNode;
  account: ReactNode;
  onNavigate: (id: NavId) => void;
  onNewService: () => void;
  onOpenPalette: () => void;
}) {
  const hubSections = detail ? null : headerSectionsFor(tab);
  // Reserve the solid ember fill for Home/Services so management pages keep one clear primary CTA.
  const primaryNewService = tab === 'home' || tab === 'services';
  const showMobileSubTabs = Boolean(mobile && hubSections);

  return (
    <header
      data-homora="app-header"
      className="border-b border-sidebar-border bg-sidebar text-sidebar-foreground"
    >
      <div className="flex min-h-16 items-center gap-1 px-3 sm:gap-2 sm:px-4 md:px-6">
        {mobile && (
          <BrandMark
            iconOnly
            onNavigate={() => onNavigate('home')}
            className="size-11 justify-center"
          />
        )}
        {/* Below lg the label stays compact and the search sits with the actions. From lg, this side and the action side both grow so the search field is centered. */}
        <div className="flex min-w-0 items-center gap-4 max-md:hidden lg:flex-1">
          {hubSections ? (
            <SectionTabs
              active={tab}
              label={hubSections.label}
              items={hubSections.items}
              onNavigate={onNavigate}
              scrollable
            />
          ) : (
            <nav aria-label={t('nav.location')} className="min-w-0">
              <ol className="m-0 flex list-none items-center gap-2 p-0 text-sm">
                <li className="text-sidebar-foreground/60 max-lg:hidden">Homora</li>
                <li aria-hidden="true" className="text-sidebar-foreground/40 max-lg:hidden">
                  /
                </li>
                <li aria-current="page" className="truncate font-medium">
                  {current}
                </li>
              </ol>
            </nav>
          )}
        </div>
        <span className="mr-auto lg:hidden" />
        <Button
          type="button"
          variant="outline"
          aria-label={t('palette.button')}
          aria-keyshortcuts="Control+K Meta+K"
          onClick={onOpenPalette}
          className="cursor-pointer justify-start gap-2 border-sidebar-border bg-sidebar-accent/40 font-normal text-sidebar-foreground/65 shadow-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground max-lg:size-11 max-lg:justify-center max-lg:border-0 max-lg:bg-transparent max-lg:p-0 lg:h-9 lg:w-64 lg:shrink-0 lg:px-2.5 xl:w-80"
        >
          <Search aria-hidden="true" className="size-4 shrink-0 max-lg:size-5" />
          <span className="truncate text-sm max-lg:sr-only">{t('palette.trigger')}</span>
          <Kbd className="ml-auto bg-sidebar-accent text-sidebar-foreground max-lg:hidden">
            Ctrl K
          </Kbd>
        </Button>
        <div className="flex items-center gap-1 sm:gap-2 lg:flex-1 lg:justify-end">
          {alerts && <RunningNowPill onNavigate={onNavigate} />}
          <HeaderStatusSlot />
          {alerts}
          {mobile ? (
            account
          ) : (
            <Button
              type="button"
              variant={primaryNewService ? 'default' : 'outline'}
              size="sm"
              onClick={onNewService}
              className="h-9 max-lg:size-10 max-lg:p-0"
            >
              <Plus aria-hidden="true" />
              <span className="max-lg:sr-only">{t('nav.newService')}</span>
            </Button>
          )}
        </div>
      </div>
      {showMobileSubTabs && hubSections && (
        <div className="border-t border-sidebar-border/60 px-3 py-1">
          <SectionTabs
            active={tab}
            label={hubSections.label}
            items={hubSections.items}
            onNavigate={onNavigate}
            scrollable
          />
        </div>
      )}
      {pagesNav && (
        <div
          data-homora="pages-bar"
          className="border-t border-sidebar-border/60 bg-sidebar-accent/20"
        >
          <div className="flex min-h-12 items-center px-3 py-1 sm:px-4 md:px-6">{pagesNav}</div>
        </div>
      )}
    </header>
  );
}

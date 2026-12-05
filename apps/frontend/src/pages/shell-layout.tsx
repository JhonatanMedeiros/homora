import { useEffect, useRef, useState } from 'react';
import { AlertsBell } from '@/features/shell/alerts-bell';
import { useBrowseState } from '@/features/workspace/use-browse-state';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { browseSearch, isBrowsePath } from '@/features/workspace/browse-params';
import type { ShellContext, ShellPlace } from './shell-context';
import type { FocusRequest } from './services-page';
import { AppShell } from '@/features/shell/app-shell';
import { PageTabs } from '@/features/workspace/home-pages/page-tabs';
import { CommandPalette } from '@/features/shell/command-palette';
import { ShortcutsDialog } from '@/features/shell/shortcuts-dialog';
import { SafeModeBanner } from '@/features/settings/safe-mode-banner';
import { useShortcuts } from '@/features/shell/use-shortcuts';
import { useShortcutsPreference } from '@/hooks/use-shortcuts-preference';
import { useAppearance } from '@/features/settings/use-appearance';
import { useCustomCss } from '@/features/settings/use-custom-css';
import { useProfile } from '@/features/settings/account/use-profile';
import { useTheme } from '@/hooks/use-theme';
import { useViewPreferences } from '@/hooks/use-view-preferences';
import { isHomeSection, navPath, type NavId } from '@/features/shell/app-nav';
import { ShellHealth } from '@/features/workspace/shell-health';
import { t } from '@/i18n';
import { Button } from '@homora/ui/button';
import { settingsPath } from '@/features/settings/sections';
import { useServices } from '@/features/catalog/use-services';

type Session = {
  onLogout: () => void;
  /** An agent token shown once, kept while its dialog is open; leaving the page warns. */
  token: string;
  setToken: (token: string) => void;
};

export function ShellLayout({ place, onLogout, token, setToken }: Session & { place: ShellPlace }) {
  const { tab, valid } = place;
  const detail = place.detail && valid;
  const routerNavigate = useNavigate();
  const location = useLocation();
  // The filters of the last browse view, for coming back to it from another section.
  const lastBrowse = useRef('');
  const browsing = isBrowsePath(location.pathname);
  useEffect(() => {
    if (browsing) lastBrowse.current = browseSearch(location.search);
  }, [browsing, location.search]);
  /** Moves within the shell; a browse view opens with the filters of the one before it. */
  const navigate = (path: string, replace = false, state?: unknown) => {
    const [pathname, query] = path.split('?');
    const carried = browsing ? browseSearch(location.search) : lastBrowse.current;
    const search =
      query === undefined && isBrowsePath(pathname) ? carried : query ? `?${query}` : '';
    routerNavigate({ pathname, search }, { replace, state });
  };
  const data = useServices();
  const browse = useBrowseState(data.activePageId);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);
  const { toggleTheme } = useTheme();
  const profileState = useProfile();
  const { profile } = profileState;
  const viewPrefs = useViewPreferences();
  // Fetches the instance appearance and applies it to the page.
  useAppearance();
  // Adds the custom stylesheet unless this tab is in safe mode (?safe=1).
  useCustomCss();

  const mapView = tab === 'services' && !detail && viewPrefs.arrange === 'map';
  const active: NavId = mapView ? 'map' : tab;
  /** The pages apply to the Summary and to the Services view. */
  const paged = valid && !detail && (tab === 'home' || tab === 'services');

  const go = (id: NavId) => {
    // The map is an arrangement of Services: choosing it, or leaving it, changes that preference.
    if (id === 'map') viewPrefs.setArrange('map');
    else if (id === 'services' && viewPrefs.arrange === 'map') viewPrefs.setArrange('group');
    navigate(navPath(id));
  };
  const addService = () => navigate('/manage/services/new');

  const [helpOpen, setHelpOpen] = useState(false);
  const [shortcutsEnabled] = useShortcutsPreference();
  useShortcuts({
    enabled: shortcutsEnabled,
    // Where services are shown; the form is a dialog and blocks the keys itself.
    canCreateService: valid && (tab === 'home' || tab === 'services'),
    onTogglePalette: () => setPaletteOpen((open) => !open),
    onOpenPalette: () => setPaletteOpen(true),
    onOpenHelp: () => setHelpOpen(true),
    onGo: go,
    onNewService: addService,
    onShowProblems: () => {
      browse.setStatusFilter('down');
      if (viewPrefs.arrange !== 'group') viewPrefs.setArrange('group');
      navigate('/services');
    },
    onGoPage: (index) => {
      const page = data.pages[index];
      if (!paged || !page) return false;
      data.selectPage(page.id);
      return true;
    },
  });

  const context: ShellContext = {
    data,
    browse,
    navigate,
    addService,
    focusRequest,
    clearFocusRequest: () => setFocusRequest(null),
    profile: profileState,
    token,
    setToken,
  };

  return (
    <AppShell
      tab={tab}
      active={active}
      detail={detail}
      title={
        !valid || detail
          ? undefined
          : tab === 'home'
            ? t('home.title')
            : tab === 'services'
              ? t('nav.services')
              : undefined
      }
      onNavigate={go}
      onNewService={addService}
      onLogout={onLogout}
      onOpenPalette={() => setPaletteOpen(true)}
      profile={profile}
      pagesNav={
        paged && data.pages.length > 0 ? (
          <PageTabs
            pages={data.pages}
            activeId={data.activePageId}
            onSelect={(id) => {
              data.selectPage(id);
              if (viewPrefs.arrange !== 'group') viewPrefs.setArrange('group');
            }}
            counts={(pageId) => {
              const onThis = data.services.filter((s) => data.pageIdOf(s.category) === pageId);
              const down = onThis.filter(
                (s) => data.statuses[s.id]?.status === 'unavailable' && !data.blockedIds.has(s.id),
              ).length;
              return { total: onThis.length, down };
            }}
            onChanged={() => data.refresh()}
          />
        ) : undefined
      }
      alerts={
        <AlertsBell
          onService={(id, probe) => routerNavigate(probe ? '/manage/probes' : `/services/${id}`)}
          onProposals={() => go('agents')}
        />
      }
    >
      <SafeModeBanner
        onEdit={() => {
          routerNavigate(settingsPath('appearance'), { state: { advanced: true } });
          window.setTimeout(
            () => document.querySelector('#ui-css')?.scrollIntoView({ behavior: 'smooth' }),
            150,
          );
        }}
      />
      {data.loaded && (!isHomeSection(tab) || detail) && (
        <ShellHealth data={data} navigate={navigate} />
      )}
      <ShortcutsDialog
        open={helpOpen}
        onOpenChange={setHelpOpen}
        singleKeysEnabled={shortcutsEnabled}
      />
      <CommandPalette
        shortcutsEnabled={shortcutsEnabled}
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        services={data.services}
        statuses={data.statuses}
        blockedIds={data.blockedIds}
        onShowMap={() => go('map')}
        onAddService={addService}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
        pageName={(service) =>
          data.pages.length > 1
            ? data.pages.find((page) => page.id === data.pageIdOf(service.category))?.name
            : undefined
        }
        onGoToCard={(service) => {
          // The card only exists in the Services view, arranged by group.
          if (viewPrefs.arrange !== 'group') viewPrefs.setArrange('group');
          data.selectPage(
            data.pageIdOf(service.category),
            tab !== 'services' || detail ? '/services' : undefined,
          );
          setFocusRequest((previous) => ({ id: service.id, nonce: (previous?.nonce ?? 0) + 1 }));
        }}
        view={viewPrefs.view}
        onViewChange={viewPrefs.setView}
        showDescriptions={viewPrefs.showDescriptions}
        onShowDescriptionsChange={viewPrefs.setShowDescriptions}
      />
      {valid ? (
        <Outlet context={context} />
      ) : (
        <section>
          <h1 className="text-3xl">{t('route.notFound')}</h1>
          <Button className="mt-4" onClick={() => navigate('/')}>
            {t('route.home')}
          </Button>
        </section>
      )}
    </AppShell>
  );
}

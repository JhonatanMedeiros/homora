import { useRef, useState } from 'react';
import { Outlet } from 'react-router';
import type { ShellContext, ShellPlace } from './shell-context';
import type { FocusRequest } from './services-page';
import { AppShell } from '@/features/shell/app-shell';
import { isHomeSection, navPath, type NavId } from '@/features/shell/app-nav';
import { ShellHealth } from '@/features/workspace/shell-health';
import { t } from '@/i18n';
import { ShellAlerts, ShellNotFound, ShellPageTabs, ShellSafeMode } from './shell-layout-parts';
import { requestToolLogout, useShellNavigation } from './use-shell-navigation';
import { ShellOverlays, type ShellOverlaysHandle } from './shell-overlays';
import { useShellState } from './use-shell-state';

type Session = {
  onLogout: () => void;
  /** An agent token shown once, kept while its dialog is open; leaving the page warns. */
  token: string;
  setToken: (token: string) => void;
};

export function ShellLayout({ place, onLogout, token, setToken }: Session & { place: ShellPlace }) {
  const { tab, valid } = place;
  const detail = place.detail && valid;
  const { navigate, routerNavigate, openTv } = useShellNavigation();
  /** The pages apply to the Summary and to the Services view. */
  const paged = Boolean(valid) && !detail && (tab === 'home' || tab === 'services');
  const { data, browse, profile, viewPrefs } = useShellState(paged);
  const [focusRequest, setFocusRequest] = useState<FocusRequest | null>(null);

  const mapView = tab === 'services' && !detail && viewPrefs.arrange === 'map';
  const active: NavId = mapView ? 'map' : tab;
  const go = (id: NavId) => {
    // The map is an arrangement of Services: choosing it, or leaving it, changes that preference.
    if (id === 'map') viewPrefs.setArrange('map');
    else if (id === 'services' && viewPrefs.arrange === 'map') viewPrefs.setArrange('group');
    navigate(navPath(id));
  };
  const addService = () => navigate('/manage/services/new');
  const overlays = useRef<ShellOverlaysHandle>(null);

  const context: ShellContext = {
    data,
    browse,
    navigate,
    addService,
    focusRequest,
    clearFocusRequest: () => setFocusRequest(null),
    profile,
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
      onTvMode={openTv}
      onNewService={addService}
      onLogout={() => requestToolLogout(onLogout)}
      onOpenPalette={() => overlays.current?.openPalette()}
      profile={profile.profile}
      pagesNav={
        paged && (data.pages.length > 0 || (!data.loaded && !data.loadError)) ? (
          <ShellPageTabs data={data} viewPrefs={viewPrefs} />
        ) : undefined
      }
      alerts={<ShellAlerts navigate={routerNavigate} go={go} />}
    >
      <ShellSafeMode navigate={routerNavigate} />
      {data.loaded && (!isHomeSection(tab) || detail) && (
        <ShellHealth data={data} navigate={navigate} />
      )}
      <ShellOverlays
        ref={overlays}
        data={data}
        browse={browse}
        viewPrefs={viewPrefs}
        tab={tab}
        detail={detail}
        valid={valid}
        paged={paged}
        go={go}
        navigate={navigate}
        addService={addService}
        setFocusRequest={setFocusRequest}
      />
      {valid ? <Outlet context={context} /> : <ShellNotFound onHome={() => navigate('/')} />}
    </AppShell>
  );
}

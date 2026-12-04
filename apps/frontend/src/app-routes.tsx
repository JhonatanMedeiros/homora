import { lazy, Suspense, type ReactNode } from 'react';
import {
  matchRoutes,
  Navigate,
  useLocation,
  useMatch,
  useNavigate,
  useParams,
  useRoutes,
  type Params,
  type RouteObject,
} from 'react-router';
import { t } from '@/i18n';
import type { Tab } from '@/features/shell/app-nav';
import { isSettingsSection, settingsPath } from '@/features/settings/sections';
import { SectionSkeleton } from '@/components/skeletons';
import { GoAlias } from '@/pages/go-alias';
import { HomePage } from '@/pages/home-page';
import { MaintenancePage } from '@/pages/maintenance-page';
import { ServiceDetailPage } from '@/pages/service-detail-page';
import { ServicesPage } from '@/pages/services-page';
import { ShellLayout } from '@/pages/shell-layout';
import { useShell, type ShellPlace } from '@/pages/shell-context';

const SettingsPage = lazy(() =>
  import('@/pages/settings-page').then((module) => ({ default: module.SettingsPage })),
);
const Agents = lazy(() =>
  import('@/features/agents/agents').then((module) => ({ default: module.Agents })),
);
const AccountPage = lazy(() =>
  import('@/pages/account-page').then((module) => ({ default: module.AccountPage })),
);
const ProbesPage = lazy(() =>
  import('@/pages/probes-page').then((module) => ({ default: module.ProbesPage })),
);
const ActivityPage = lazy(() =>
  import('@/pages/activity-page').then((module) => ({ default: module.ActivityPage })),
);
const IntegrationsPage = lazy(() =>
  import('@/pages/integrations-page').then((module) => ({ default: module.IntegrationsPage })),
);

/** A positive whole number from the URL, or null. */
function routeId(value: string | undefined): number | null {
  const number = Number(value);
  return value && /^[1-9]\d*$/u.test(value) && Number.isSafeInteger(number) ? number : null;
}

/** What the shell shows for a route; `valid` rejects parameters that name nothing. */
type Place = { tab: Tab; detail?: boolean; valid?: (params: Params) => boolean };
const place = (tab: Tab, more: Omit<Place, 'tab'> = {}): Place => ({ tab, ...more });
const hasId = (params: Params) => routeId(params.id) !== null;

function Section({ children }: { children: ReactNode }) {
  return <Suspense fallback={<SectionSkeleton label={t('common.loading')} />}>{children}</Suspense>;
}

function HomeRoute() {
  const { data, browse, navigate } = useShell();
  const routerNavigate = useNavigate();
  return (
    <HomePage
      data={data}
      browse={browse}
      navigate={navigate}
      onEditService={(id, formSection) =>
        routerNavigate(`/manage/services/${id}/edit`, { state: { section: formSection } })
      }
    />
  );
}

function MaintenanceRoute() {
  const { data, browse, navigate } = useShell();
  return <MaintenancePage data={data} browse={browse} navigate={navigate} />;
}

/** The Services view; the new and edit routes open the card form over it. */
function ServicesRoute() {
  const shell = useShell();
  const location = useLocation();
  const creating = Boolean(useMatch('/manage/services/new'));
  const editing = routeId(useParams().id);
  return (
    <ServicesPage
      data={shell.data}
      browse={shell.browse}
      focusRequest={shell.focusRequest}
      onFocusHandled={shell.clearFocusRequest}
      formRoute={creating ? 'new' : editing}
      formSection={location.state?.section === 'access' ? 'access' : undefined}
      navigate={shell.navigate}
      onAddService={shell.addService}
    />
  );
}

function ServiceDetailRoute() {
  const { data, navigate } = useShell();
  const id = routeId(useParams().id) ?? 0;
  return (
    <ServiceDetailPage
      key={id}
      id={id}
      services={data.services}
      loaded={data.loaded}
      statuses={data.statuses}
      blockedIds={data.blockedIds}
      navigate={navigate}
    />
  );
}

function IntegrationsRoute() {
  const { data } = useShell();
  return (
    <Section>
      <IntegrationsPage onImported={data.refresh} />
    </Section>
  );
}

function SettingsRoute() {
  const { data } = useShell();
  return (
    <Section>
      <SettingsPage onImported={data.refresh} />
    </Section>
  );
}

function AccountRoute() {
  const { profile } = useShell();
  return (
    <Section>
      <AccountPage
        profile={profile.profile}
        failed={profile.failed}
        onProfileChange={profile.setProfile}
      />
    </Section>
  );
}

function AgentsRoute() {
  const { data, token, setToken } = useShell();
  const routerNavigate = useNavigate();
  return (
    <Section>
      <Agents
        services={data.services}
        onApplied={data.refresh}
        token={token}
        setToken={setToken}
        onSetupConnection={(draft) =>
          routerNavigate('/manage/integrations', { state: { connectionDraft: draft } })
        }
      />
    </Section>
  );
}

/**
 * The pages inside the shell. The routes that show the same page sit at the same depth, so moving
 * between them (Services and its card form, or two settings sections) keeps the page mounted.
 */
const shellRoutes: (RouteObject & { handle: Place })[] = [
  { index: true, element: <HomeRoute />, handle: place('home') },
  { path: 'services', element: <ServicesRoute />, handle: place('services') },
  { path: 'manage/services/new', element: <ServicesRoute />, handle: place('services') },
  {
    path: 'manage/services/:id/edit',
    element: <ServicesRoute />,
    handle: place('services', { valid: hasId }),
  },
  {
    path: 'services/:id',
    element: <ServiceDetailRoute />,
    handle: place('services', { detail: true, valid: hasId }),
  },
  { path: 'maintenance', element: <MaintenanceRoute />, handle: place('maintenance') },
  {
    path: 'manage/probes',
    element: (
      <Section>
        <ProbesPage />
      </Section>
    ),
    handle: place('probes'),
  },
  { path: 'manage/integrations', element: <IntegrationsRoute />, handle: place('integrations') },
  { path: 'manage/agents', element: <AgentsRoute />, handle: place('agents') },
  {
    path: 'manage/activity',
    element: (
      <Section>
        <ActivityPage />
      </Section>
    ),
    handle: place('activity'),
  },
  { path: 'account', element: <AccountRoute />, handle: place('account') },
  { path: 'manage/settings', element: <SettingsRoute />, handle: place('settings') },
  {
    path: 'manage/settings/:section',
    element: <SettingsRoute />,
    handle: place('settings', { valid: (params) => isSettingsSection(params.section) }),
  },
  { path: 'manage/settings/*', handle: place('settings', { valid: () => false }) },
  { path: '*', handle: place('services', { valid: () => false }) },
];

/** Old links keep working: each moved place redirects to where it lives now. */
const legacyRedirects: RouteObject[] = [
  // Services and groups are managed on the Services view (Organize); the old list is gone.
  { path: '/manage', element: <Navigate replace to="/manage/integrations" /> },
  { path: '/manage/services', element: <Navigate replace to="/services" /> },
  // The account used to be a management tab.
  { path: '/manage/account', element: <Navigate replace to="/account" /> },
  // Docker discovery now lives under Integrations; alerts are one page.
  { path: '/manage/settings/discovery', element: <Navigate replace to="/manage/integrations" /> },
  ...['notifications', 'monitoring'].map((old) => ({
    path: `/manage/settings/${old}`,
    element: <Navigate replace to={settingsPath('alerts')} />,
  })),
];

/** Where a path sits in the shell. */
function shellPlace(pathname: string): ShellPlace {
  const match = matchRoutes(shellRoutes, pathname)?.at(-1);
  const found = (match?.route.handle as Place | undefined) ?? place('services');
  return {
    tab: found.tab,
    detail: found.detail ?? false,
    valid: Boolean(match) && (found.valid?.(match?.params ?? {}) ?? true),
  };
}

type Session = { onLogout: () => void; token: string; setToken: (token: string) => void };

function Shell(session: Session) {
  const { pathname } = useLocation();
  return <ShellLayout {...session} place={shellPlace(pathname)} />;
}

/** The signed-in application: aliases, the legacy redirects and the shell with its pages. */
export function AppRoutes(session: Session) {
  return useRoutes([
    { path: '/go/*', element: <GoAlias /> },
    ...legacyRedirects,
    { path: '/', element: <Shell {...session} />, children: shellRoutes },
  ]);
}

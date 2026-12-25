import { lazy, Suspense } from 'react';
import {
  matchRoutes,
  Navigate,
  useLocation,
  useRoutes,
  type Params,
  type RouteObject,
} from 'react-router';
import { isNetworkSection, type Tab } from '@/features/shell/app-nav';
import {
  accountPath,
  isAccountSection,
  isSettingsSection,
  settingsPath,
} from '@/features/settings/sections';
import { AuthLoading } from '@/features/shell/auth/auth-loading';
import { TV_PATH } from '@/lib/tv-route';
import { GoAlias } from '@/pages/go-alias';
import { ToolsRoute } from '@/pages/tools-page';
import { isToolSlug } from '@/features/workspace/toolbox/registry';
import {
  AccountRoute,
  ActivityRoute,
  AlertCenterRoute,
  CapacityRoute,
  AgentsRoute,
  HomeRoute,
  HeartbeatsRoute,
  IntegrationsRoute,
  InventoryRoute,
  KnowledgeRoute,
  MaintenanceRoute,
  NetworkRoute,
  ProbesRoute,
  ServiceDetailRoute,
  ServicesRoute,
  SettingsRoute,
} from '@/pages/shell-pages';
import { routeId } from '@/pages/route-id';
import { ShellLayout } from '@/pages/shell-layout';
import { type ShellPlace } from '@/pages/shell-context';

/** TV Mode replaces the whole shell, so it is a page of its own. */
const TvPage = lazy(() => import('@/pages/tv-page').then((module) => ({ default: module.TvPage })));

/** What the shell shows for a route; `valid` rejects parameters that name nothing. */
type Place = { tab: Tab; detail?: boolean; valid?: (params: Params) => boolean };
const place = (tab: Tab, more: Omit<Place, 'tab'> = {}): Place => ({ tab, ...more });
const hasId = (params: Params) => routeId(params.id) !== null;
const knowledge = place('knowledge');
const knowledgeRecord = place('knowledge', { valid: hasId });
const inventory = place('inventory');
const hasUid = (params: Params) => /^[A-Za-z0-9_-]{1,64}$/u.test(params.uid ?? '');
const inventoryRecord = place('inventory', { valid: hasUid });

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
  { path: 'network', element: <NetworkRoute />, handle: place('network') },
  {
    path: 'network/devices/:uid',
    element: <NetworkRoute />,
    handle: place('network', { detail: true, valid: hasUid }),
  },
  {
    path: 'network/:section',
    element: <NetworkRoute />,
    handle: place('network', { valid: (params) => isNetworkSection(params.section ?? '') }),
  },
  { path: 'inventory', element: <InventoryRoute view="items" />, handle: inventory },
  {
    path: 'inventory/categories',
    element: <InventoryRoute view="categories" />,
    handle: inventory,
  },
  {
    path: 'inventory/locations',
    element: <InventoryRoute view="locations" />,
    handle: inventory,
  },
  {
    path: 'inventory/suggestions',
    element: <InventoryRoute view="suggestions" />,
    handle: inventory,
  },
  { path: 'inventory/network', element: <InventoryRoute view="network" />, handle: inventory },
  {
    path: 'inventory/network/subnets/:uid',
    element: <InventoryRoute view="subnet" />,
    handle: inventoryRecord,
  },
  { path: 'inventory/import', element: <InventoryRoute view="import" />, handle: inventory },
  { path: 'inventory/labels', element: <InventoryRoute view="labels" />, handle: inventory },
  { path: 'inventory/energy', element: <InventoryRoute view="energy" />, handle: inventory },
  { path: 'inventory/diagrams', element: <InventoryRoute view="diagrams" />, handle: inventory },
  {
    path: 'inventory/diagrams/:uid',
    element: <InventoryRoute view="diagram" />,
    handle: inventoryRecord,
  },
  { path: 'inventory/racks', element: <InventoryRoute view="racks" />, handle: inventory },
  {
    path: 'inventory/racks/:uid',
    element: <InventoryRoute view="rack" />,
    handle: inventoryRecord,
  },
  { path: 'inventory/assets/new', element: <InventoryRoute view="new-asset" />, handle: inventory },
  {
    path: 'inventory/assets/:uid',
    element: <InventoryRoute view="asset" />,
    handle: inventoryRecord,
  },
  {
    path: 'inventory/assets/:uid/edit',
    element: <InventoryRoute view="edit-asset" />,
    handle: inventoryRecord,
  },
  { path: 'manage/capacity', element: <CapacityRoute />, handle: place('capacity') },
  {
    path: 'manage/capacity/:id',
    element: <CapacityRoute />,
    handle: place('capacity'),
  },
  {
    path: 'manage/probes',
    element: <ProbesRoute />,
    handle: place('probes'),
  },
  { path: 'manage/heartbeats', element: <HeartbeatsRoute />, handle: place('heartbeats') },
  { path: 'manage/integrations', element: <IntegrationsRoute />, handle: place('integrations') },
  { path: 'manage/agents', element: <AgentsRoute />, handle: place('agents') },
  {
    path: 'manage/activity',
    element: <ActivityRoute />,
    handle: place('activity'),
  },
  { path: 'manage/alerts', element: <AlertCenterRoute />, handle: place('alerts') },
  { path: 'tools', element: <ToolsRoute />, handle: place('tools') },
  {
    path: 'tools/:slug',
    element: <ToolsRoute />,
    handle: place('tools', { valid: (params) => isToolSlug(params.slug) }),
  },
  { path: 'manage/knowledge', element: <KnowledgeRoute view="library" />, handle: knowledge },
  {
    path: 'manage/knowledge/memory',
    element: <KnowledgeRoute view="memory" />,
    handle: knowledge,
  },
  {
    path: 'manage/knowledge/insights',
    element: <KnowledgeRoute view="insights" />,
    handle: knowledge,
  },
  {
    path: 'manage/knowledge/activity',
    element: <KnowledgeRoute view="activity" />,
    handle: knowledge,
  },
  {
    path: 'manage/knowledge/memory/:id',
    element: <KnowledgeRoute view="resolution" />,
    handle: knowledgeRecord,
  },
  {
    path: 'manage/knowledge/memory/:id/runbook',
    element: <KnowledgeRoute view="solution-runbook" />,
    handle: knowledgeRecord,
  },
  {
    path: 'manage/knowledge/incidents/:incidentId',
    element: <KnowledgeRoute view="incident" />,
    handle: place('knowledge', { valid: (params) => routeId(params.incidentId) !== null }),
  },
  {
    path: 'manage/knowledge/runs/:id',
    element: <KnowledgeRoute view="run" />,
    handle: knowledgeRecord,
  },
  {
    path: 'manage/knowledge/runbooks/new',
    element: <KnowledgeRoute view="new-runbook" />,
    handle: knowledge,
  },
  {
    path: 'manage/knowledge/runbooks/:id',
    element: <KnowledgeRoute view="runbook" />,
    handle: knowledgeRecord,
  },
  {
    path: 'manage/knowledge/runbooks/:id/edit',
    element: <KnowledgeRoute view="edit-runbook" />,
    handle: knowledgeRecord,
  },
  { path: 'account', element: <AccountRoute />, handle: place('account') },
  {
    path: 'account/:section',
    element: <AccountRoute />,
    handle: place('account', { valid: (params) => isAccountSection(params.section) }),
  },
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
  // Browser preferences moved to the account; the shared look and the pages stayed here.
  {
    path: '/manage/settings/appearance',
    element: <Navigate replace to={settingsPath('visual')} />,
  },
  { path: '/manage/settings/home', element: <Navigate replace to={settingsPath('pages')} /> },
  { path: '/manage/settings/topbar', element: <Navigate replace to={accountPath('see')} /> },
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
    {
      path: TV_PATH,
      element: (
        <Suspense fallback={<AuthLoading />}>
          <TvPage />
        </Suspense>
      ),
    },
    ...legacyRedirects,
    { path: '/', element: <Shell {...session} />, children: shellRoutes },
  ]);
}

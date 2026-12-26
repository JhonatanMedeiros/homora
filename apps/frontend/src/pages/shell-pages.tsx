import { lazy, Suspense, type ReactNode } from 'react';
import { Link, useLocation, useMatch, useNavigate, useParams } from 'react-router';
import { t } from '@/i18n';
import type { KnowledgeViewName } from '@/features/monitoring/knowledge/index';
import type { InventoryViewName } from '@/features/catalog/inventory/index';
import { SectionSkeleton } from '@/components/skeletons';
import { HomePageWithHeartbeats } from '@/pages/home-page';
import { MaintenancePage } from '@/pages/maintenance-page';
import { ServiceDetailPage } from '@/pages/service-detail-page';
import { ServicesPageWithHeartbeats } from '@/pages/services-page';
import { useShell } from '@/pages/shell-context';
import { isPlaygroundMode, routeId } from '@/pages/route-id';

/** What each shell route shows; the rarely used pages load when first opened. */
const LinkedInventory = lazy(() =>
  import('@/features/catalog/inventory/index').then((module) => ({
    default: module.LinkedInventory,
  })),
);
const MonitorEquipment = lazy(() =>
  import('@/features/catalog/inventory/index').then((module) => ({
    default: module.MonitorEquipment,
  })),
);
const InventoryPage = lazy(() =>
  import('@/pages/inventory-page').then((module) => ({ default: module.InventoryPage })),
);
const SettingsPage = lazy(() =>
  import('@/pages/settings-page').then((module) => ({ default: module.SettingsPage })),
);
const Agents = lazy(() =>
  import('@/features/agents/agents').then((module) => ({ default: module.Agents })),
);
const AccountPage = lazy(() =>
  import('@/pages/account-page').then((module) => ({ default: module.AccountPage })),
);
const BrowserPreferences = lazy(() =>
  import('@/features/settings/interface/index').then((module) => ({
    default: module.BrowserPreferences,
  })),
);
const ProbesPage = lazy(() =>
  import('@/pages/probes-page').then((module) => ({ default: module.ProbesPage })),
);
const HeartbeatsPage = lazy(() =>
  import('@/pages/heartbeats-page').then((module) => ({ default: module.HeartbeatsPage })),
);
const ActivityPage = lazy(() =>
  import('@/pages/activity-page').then((module) => ({ default: module.ActivityPage })),
);
const AlertCenterPage = lazy(() =>
  import('@/pages/alert-center-page').then((module) => ({ default: module.AlertCenterPage })),
);
const NetworkPage = lazy(() =>
  import('@/pages/network-page').then((module) => ({ default: module.NetworkPage })),
);
const CapacityPage = lazy(() =>
  import('@/pages/capacity-page').then((module) => ({ default: module.CapacityPage })),
);
const IntegrationsPage = lazy(() =>
  import('@/pages/integrations-page').then((module) => ({ default: module.IntegrationsPage })),
);

const KnowledgePage = lazy(() =>
  import('@/pages/knowledge-page').then((module) => ({ default: module.KnowledgePage })),
);

function Section({ children }: { children: ReactNode }) {
  return <Suspense fallback={<SectionSkeleton label={t('common.loading')} />}>{children}</Suspense>;
}

export function HomeRoute() {
  const { data, browse, navigate } = useShell();
  return (
    <HomePageWithHeartbeats
      data={data}
      browse={browse}
      navigate={navigate}
      onEditService={(id, formSection) =>
        navigate(`/manage/services/${id}/edit`, false, { section: formSection })
      }
    />
  );
}

export function MaintenanceRoute() {
  const { data, navigate } = useShell();
  const { state, key } = useLocation();
  const serviceId: unknown = state?.serviceId;
  return (
    <MaintenancePage
      data={data}
      navigate={navigate}
      request={typeof serviceId === 'number' ? { serviceId, key } : undefined}
    />
  );
}

/** The Services view; the new and edit routes open the card form over it. */
export function ServicesRoute() {
  const shell = useShell();
  const location = useLocation();
  const creating = Boolean(useMatch('/manage/services/new'));
  const editing = routeId(useParams().id);
  return (
    <ServicesPageWithHeartbeats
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

export function ServiceDetailRoute() {
  const { data, navigate } = useShell();
  const id = routeId(useParams().id) ?? 0;
  return (
    <div className="flex flex-col gap-5">
      <ServiceDetailPage
        key={id}
        id={id}
        services={data.services}
        loaded={data.loaded}
        statuses={data.statuses}
        blockedIds={data.blockedIds}
        navigate={navigate}
      />
      {data.loaded && id > 0 && !isPlaygroundMode() ? (
        <Suspense fallback={null}>
          <LinkedInventory serviceId={id} />
        </Suspense>
      ) : null}
    </div>
  );
}

export function NetworkRoute() {
  const { section, uid } = useParams();
  const { openMap } = useShell();
  return (
    <Section>
      <NetworkPage section={section} deviceUid={uid} onOpenMap={openMap} />
    </Section>
  );
}

export function CapacityRoute() {
  const { id } = useParams();
  return (
    <Section>
      <CapacityPage id={id} />
    </Section>
  );
}

export function IntegrationsRoute() {
  const { data } = useShell();
  return (
    <Section>
      <IntegrationsPage onImported={data.refresh} />
    </Section>
  );
}

export function SettingsRoute() {
  const { data } = useShell();
  return (
    <Section>
      <SettingsPage onImported={data.refresh} />
    </Section>
  );
}

const accountSection = (value: string | undefined) =>
  value === 'protection' || value === 'access' || value === 'see' ? value : null;

export function AccountRoute() {
  const { profile } = useShell();
  const open = accountSection(useParams().section);
  if (isPlaygroundMode()) {
    if (open === 'see') {
      return (
        <Section>
          <section aria-label={t('account.section.see')} className="flex flex-col gap-6">
            <Link
              to="/account"
              className="inline-flex min-h-11 w-fit items-center text-sm font-medium"
            >
              {t('account.title')}
            </Link>
            <h1 className="text-2xl font-semibold tracking-tight">{t('account.section.see')}</h1>
            <BrowserPreferences />
          </section>
        </Section>
      );
    }
    return (
      <section aria-label={t('account.title')} className="flex flex-col gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t('account.title')}</h1>
        <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
          {profile.profile
            ? `${profile.profile.name} (${profile.profile.email})`
            : t('account.description')}
        </p>
        <Link to="/account/see" className="text-sm font-medium underline underline-offset-4">
          {t('account.section.see')}
        </Link>
      </section>
    );
  }
  return (
    <Section>
      <AccountPage
        profile={profile.profile}
        failed={profile.failed}
        section={open}
        onProfileChange={profile.setProfile}
      />
    </Section>
  );
}

export function AgentsRoute() {
  const { data, token, setToken } = useShell();
  const routerNavigate = useNavigate();
  return (
    <Section>
      <Agents
        services={data.services}
        onApplied={data.refresh}
        token={token}
        setToken={setToken}
        onSetupConnection={(draft) => {
          void routerNavigate('/manage/integrations', { state: { connectionDraft: draft } });
        }}
      />
    </Section>
  );
}

const equipmentOf = (monitorId: number) => (
  <Suspense fallback={null}>
    <MonitorEquipment monitorId={monitorId} />
  </Suspense>
);

export function ProbesRoute() {
  return (
    <Section>
      <ProbesPage related={isPlaygroundMode() ? undefined : equipmentOf} />
    </Section>
  );
}

export function HeartbeatsRoute() {
  return (
    <Section>
      <HeartbeatsPage />
    </Section>
  );
}

export function ActivityRoute() {
  return (
    <Section>
      <ActivityPage />
    </Section>
  );
}

export function AlertCenterRoute() {
  return (
    <Section>
      <AlertCenterPage />
    </Section>
  );
}

export function KnowledgeRoute({ view }: { view: KnowledgeViewName }) {
  return (
    <Section>
      <KnowledgePage view={view} />
    </Section>
  );
}

export function InventoryRoute({ view }: { view: InventoryViewName }) {
  return (
    <Section>
      <InventoryPage view={view} />
    </Section>
  );
}

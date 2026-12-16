import { LoadErrorAlert } from '@/components/load-error-alert';
import { SectionSkeleton } from '@/components/skeletons';
import { ServicesEmpty } from '@/features/catalog/services-empty';
import { StaleStatusAlert } from '@/features/catalog/stale-status-alert';
import { OnboardingCard } from '@/features/settings/onboarding/onboarding-card';
import { t } from '@/i18n';
import { ConnectivityReferenceHint } from '@/features/monitoring/connectivity-reference-hint';
import { HealthPill } from '@/features/workspace/health-pill';
import { AwaySummary } from '@/features/workspace/summary/away-summary';
import { CapacitySummary } from '@/features/workspace/summary/capacity-summary';
import type { useHomeArea } from '@/features/workspace/use-home-area';
import type { useServices } from '@/features/catalog/use-services';

type Area = ReturnType<typeof useHomeArea>;

/** The health pill and what stands between the person and the widgets: alerts, setup, loading. */
export function HomeHeader({
  data,
  area,
  range,
  ready,
  setupKnown,
  empty,
  pendingProposals,
  navigate,
  onService,
  onProbes,
}: {
  data: ReturnType<typeof useServices>;
  area: Area;
  range: Parameters<typeof HealthPill>[0]['range'];
  ready: boolean;
  /** Whether the Getting started checklist has answered, shown or not. */
  setupKnown: boolean;
  empty: boolean;
  pendingProposals: number;
  navigate: (path: string, replace?: boolean) => void;
  onService: (id: number) => void;
  onProbes: () => void;
}) {
  const { sources, model, health, actions } = area;
  return (
    <>
      <HealthPill
        data={data}
        sources={sources}
        health={health}
        impacts={model.impacts}
        hostPaths={model.hostPaths}
        range={range}
        onService={onService}
        onProbes={onProbes}
        onConnections={() => navigate('/manage/integrations')}
        onAcknowledge={(members, minutes) => void actions.acknowledge(members, minutes)}
      />
      <StaleStatusAlert data={data} />
      {ready && (
        <ConnectivityReferenceHint
          statuses={data.statuses}
          probes={sources.probeList.probes}
          onChoose={onProbes}
        />
      )}
      {ready && setupKnown && <OnboardingCard navigate={navigate} alreadyRead />}
      {ready && setupKnown && !empty && (
        <AwaySummary
          openIncidents={sources.overview?.open}
          maintenanceWindows={sources.maintenance.windows}
          pendingProposals={pendingProposals}
          now={sources.clock}
          onNavigate={navigate}
        />
      )}
      {data.loadError && (
        <LoadErrorAlert message={data.loadError} onRetry={() => void data.refresh()} />
      )}
      {(!data.loaded || !setupKnown) && !data.loadError && (
        <SectionSkeleton label={t('common.loading')} />
      )}
      {empty && (
        <ServicesEmpty hasServices={false} onAdd={() => navigate('/manage/services/new')} />
      )}
      {empty && <CapacitySummary onManage={() => navigate('/manage/settings/alerts')} />}
    </>
  );
}

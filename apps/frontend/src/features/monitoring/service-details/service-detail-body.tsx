import type { Service } from '@homora/shared';
import { MaintenancePanel } from '../maintenance/index';
import { DetailChecks } from './service-detail-checks';
import { DetailFallbackChain } from './detail-fallback-chain';
import { DetailFigures } from './service-detail-figures';
import { DetailIncidents } from './service-detail-incidents';
import { DetailLatency } from './service-detail-latency';
import { DetailPatterns } from './service-detail-patterns';
import { ServiceStateExplanation } from './service-state-explanation';
import type { serviceDetailModel } from './service-detail-model';

/** What a service's page shows under its heading: numbers, latency, patterns, incidents, checks. */
export function DetailBody({
  screen,
  services,
}: {
  screen: ReturnType<typeof serviceDetailModel>;
  services: Service[];
}) {
  const { detail, setMaintenanceVersion, now } = screen;
  return (
    <>
      <DetailFigures screen={screen} />
      <ServiceStateExplanation serviceId={screen.id} />
      <DetailFallbackChain screen={screen} services={services} />
      <DetailLatency screen={screen} />
      <DetailPatterns screen={screen} />
      <DetailIncidents screen={screen} />
      <MaintenancePanel
        windows={detail.maintenance}
        failed={detail.maintenanceFailed}
        now={now}
        onChanged={() => setMaintenanceVersion((value) => value + 1)}
      />
      <DetailChecks screen={screen} />
    </>
  );
}

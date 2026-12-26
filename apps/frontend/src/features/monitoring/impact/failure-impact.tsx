import { networkImpactRoutes } from '@homora/contracts';
import { Skeleton } from '@homora/ui/skeleton';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { LoadingRegion } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { ImpactReportView } from './impact-report';

type Props = {
  /** One recorded incident; without it, what is failing now. */
  incidentId?: number;
  /** Whose incident that is: it cannot be offered as the cause of itself. */
  monitorId?: number;
  onNavigate?: () => void;
};

/** Likely causes of the failures with their evidence, and what they reach. */
export function FailureImpact({ incidentId, monitorId, onNavigate }: Props) {
  const { data, isError, refetch } = useApiQuery(
    networkImpactRoutes.get,
    { query: incidentId === undefined ? {} : { incident: String(incidentId) } },
    { refetchInterval: 60_000 },
  );
  return (
    <>
      {isError && <LoadErrorAlert message={t('impact.failed')} onRetry={() => void refetch()} />}
      {data ? (
        <ImpactReportView report={data} monitorId={monitorId} onNavigate={onNavigate} />
      ) : null}
      {!data && !isError && (
        <LoadingRegion label={t('impact.loading')}>
          <Skeleton className="h-16 w-full" />
        </LoadingRegion>
      )}
    </>
  );
}

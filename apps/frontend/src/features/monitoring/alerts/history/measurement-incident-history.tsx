import { alertControls, type AlertMeasurementIncident } from '@homora/contracts';
import { StatusLight } from '@/components/status-light';
import { formatDateTime, t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { AcknowledgeButton } from './incident-row';
import { HistoryFrame } from './history-frame';
import { useHistoryCursor } from './use-history-cursor';

function MeasurementRow({ entry }: { entry: AlertMeasurementIncident }) {
  const status =
    entry.endedAt === null ? (entry.acknowledgement ? 'acknowledged' : 'open') : 'resolved';
  const source =
    entry.source === 'local'
      ? t('alertCenter.measurement.local')
      : (entry.sourceName ?? t('alertCenter.measurement.remote'));
  const lightState =
    status === 'open' ? 'unavailable' : status === 'acknowledged' ? 'degraded' : 'available';
  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <p className="font-medium">{source}</p>
          <StatusLight
            state={lightState}
            label={t(`alertCenter.incident.${status}`)}
            className="text-xs"
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {t('alertCenter.measurement.count', { failing: entry.failing, measured: entry.measured })}{' '}
          · {t('alertCenter.incident.started', { date: formatDateTime(entry.startedAt) })}
        </p>
        {entry.endedAt !== null && (
          <p className="text-xs text-muted-foreground">
            {t('alertCenter.incident.ended', { date: formatDateTime(entry.endedAt) })}
          </p>
        )}
        {entry.acknowledgement && (
          <p className="text-xs text-muted-foreground">
            {t('alertCenter.incident.acknowledgedAt', {
              actor: entry.acknowledgement.actor,
              date: formatDateTime(entry.acknowledgement.acknowledgedAt),
            })}
          </p>
        )}
      </div>
      {status === 'open' && (
        <div className="shrink-0">
          <AcknowledgeButton id={entry.id} measurement />
        </div>
      )}
    </li>
  );
}

export function MeasurementIncidentHistory({
  state,
}: {
  state: 'open' | 'acknowledged' | 'resolved' | 'all';
}) {
  const cursor = useHistoryCursor();
  const query = useApiQuery(alertControls.measurementIncidents, {
    query: { state, limit: 20, before: cursor.before },
  });
  return (
    <section aria-labelledby="measurement-incidents-title" className="flex flex-col gap-3">
      <h2 id="measurement-incidents-title" className="text-base font-semibold">
        {t('alertCenter.measurement.title')}
      </h2>
      <p className="text-sm text-muted-foreground">{t('alertCenter.measurement.hint')}</p>
      <HistoryFrame
        cursor={cursor}
        pending={query.isPending}
        error={query.isError}
        retry={() => void query.refetch()}
        next={query.data?.nextBefore ?? null}
        empty="alertCenter.measurement.none"
      >
        {(query.data?.items ?? []).map((entry) => (
          <MeasurementRow key={entry.id} entry={entry} />
        ))}
      </HistoryFrame>
    </section>
  );
}

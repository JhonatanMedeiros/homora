import { alertControls, type AlertMeasurementIncident } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { formatDateTime, t } from '@/i18n';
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
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">{source}</p>
        <Badge variant="outline">{t(`alertCenter.incident.${status}`)}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('alertCenter.measurement.count', { failing: entry.failing, measured: entry.measured })} ·{' '}
        {t('alertCenter.incident.started', { date: formatDateTime(entry.startedAt) })}
      </p>
      {entry.endedAt !== null && (
        <p className="text-sm text-muted-foreground">
          {t('alertCenter.incident.ended', { date: formatDateTime(entry.endedAt) })}
        </p>
      )}
      {entry.acknowledgement && (
        <p className="text-sm text-muted-foreground">
          {t('alertCenter.incident.acknowledgedAt', {
            actor: entry.acknowledgement.actor,
            date: formatDateTime(entry.acknowledgement.acknowledgedAt),
          })}
        </p>
      )}
      {status === 'open' && <AcknowledgeButton id={entry.id} measurement />}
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
      <h3 id="measurement-incidents-title" className="text-base font-semibold">
        {t('alertCenter.measurement.title')}
      </h3>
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

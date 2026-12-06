import { useEffect, useState, useRef } from 'react';
import type { EvidenceBundle } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Skeleton } from '@homora/ui/skeleton';
import { LoadingRegion } from '@/components/skeletons';
import { useNow } from '@/hooks/use-now';
import { IncidentEvidenceDialog } from './incident-evidence-dialog';
import { IncidentInvestigationDialog } from '@/features/monitoring/investigation/incident-investigation-dialog';
import { useMonitorNames } from '@/features/monitoring/investigation/use-monitor-names';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { formatDateTime, t } from '@/i18n';
import { monitoring } from '@homora/contracts';
import { api } from '@/lib/api-client';

type Summary = {
  from: string;
  to: string;
  truncated: boolean;
  evidence: EvidenceBundle;
  monitors: { monitorId: number; opened: number; recovered: number; total: number }[];
  monitorsTruncated: boolean;
};

export function OperationalSummary() {
  const [enabled, setEnabled] = useState(false);
  const now = useNow();
  const [range, setRange] = useState<'24h' | '7d'>('24h');
  const [data, setData] = useState<Summary | null>(null);
  const monitorName = useMonitorNames(data !== null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [investigationId, setInvestigationId] = useState<number | null>(null);
  const [target, setTarget] = useState<{ monitorId: string; incidentId: string } | null>(null);
  const [seenQuery, setSeenQuery] = useState({ enabled, range, attempt });
  if (seenQuery.enabled !== enabled || seenQuery.range !== range || seenQuery.attempt !== attempt) {
    setSeenQuery({ enabled, range, attempt });
    if (enabled) {
      setLoading(true);
      setData(null);
      setFailed(false);
    }
  }
  const requestedAttempt = useRef(attempt);
  useEffect(() => {
    const generation = attempt;
    requestedAttempt.current = generation;
    if (!enabled) return;
    const controller = new AbortController();
    const isCurrent = () =>
      !controller.signal.aborted && Object.is(requestedAttempt.current, generation);
    void api
      .request(monitoring.operationalSummary, { query: { range }, signal: controller.signal })
      .then((result) => {
        if (isCurrent()) setData(result);
        return null;
      })
      .catch(() => {
        if (isCurrent()) setFailed(true);
      })
      .finally(() => {
        if (isCurrent()) setLoading(false);
      });
    return () => controller.abort();
  }, [enabled, range, attempt]);
  const events = data?.evidence.items.filter((item) => item.kind === 'fact') ?? [];
  return (
    <section aria-labelledby="operational-summary-title" className="flex flex-col gap-3">
      <h2 id="operational-summary-title" className="text-lg font-semibold">
        {t('operationalSummary.title')}
      </h2>
      {enabled ? (
        <>
          <ToggleGroup
            type="single"
            variant="outline"
            value={range}
            aria-label={t('operationalSummary.range')}
            onValueChange={(value) => {
              if (value === '24h' || value === '7d') setRange(value);
            }}
          >
            <ToggleGroupItem value="24h">{t('operationalSummary.24h')}</ToggleGroupItem>
            <ToggleGroupItem value="7d">{t('operationalSummary.7d')}</ToggleGroupItem>
          </ToggleGroup>
          {loading && (
            <LoadingRegion label={t('operationalSummary.loading')}>
              <Skeleton className="h-16 w-full" />
            </LoadingRegion>
          )}
          {failed && (
            <div role="alert">
              <p>{t('operationalSummary.error')}</p>
              <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
                {t('operationalSummary.show')}
              </Button>
            </div>
          )}
          {data && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-muted-foreground">
                  {t('operationalSummary.updated', { time: formatDateTime(data.to) })}
                </p>
                <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
                  {t('operationalSummary.refresh')}
                </Button>
              </div>
              {now - Date.parse(data.to) > 120_000 && (
                <p role="status">{t('operationalSummary.stale')}</p>
              )}
              <p className="text-sm text-muted-foreground">
                {t('operationalSummary.period', {
                  from: formatDateTime(data.from),
                  to: formatDateTime(data.to),
                })}{' '}
                · {t('operationalSummary.source')}
              </p>
              <p className="text-sm text-muted-foreground">{t('operationalSummary.coverage')}</p>
              {(data.monitors?.length ?? 0) > 0 && (
                <section aria-labelledby="summary-monitors">
                  <h3 id="summary-monitors" className="font-semibold">
                    {t('operationalSummary.byMonitor')}
                  </h3>
                  <ul className="flex flex-col gap-2 pt-2">
                    {data.monitors.map((monitor) => (
                      <li key={monitor.monitorId} className="text-sm">
                        <span className="font-medium">
                          {monitorName(String(monitor.monitorId))}
                        </span>
                        {' · '}
                        {t('operationalSummary.counts', {
                          opened: monitor.opened,
                          recovered: monitor.recovered,
                          total: monitor.total,
                        })}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {data.monitorsTruncated && <p>{t('operationalSummary.monitorsTruncated')}</p>}
              {data.truncated && <p>{t('operationalSummary.truncated')}</p>}
              {events.length === 0 ? (
                <p>{t('operationalSummary.empty')}</p>
              ) : (
                <section aria-labelledby="summary-events">
                  <h3 id="summary-events" className="font-semibold">
                    {t('operationalSummary.events')}
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {events.map((item) => (
                      <li key={item.id} className="flex flex-wrap gap-x-3 gap-y-1">
                        <span>
                          {item.attributes.event === 'opened'
                            ? t('operationalSummary.opened')
                            : t('operationalSummary.recovered')}
                        </span>
                        <time dateTime={item.observedAt}>{formatDateTime(item.observedAt)}</time>
                        <Button
                          variant="link"
                          className="h-auto p-0"
                          aria-label={t('investigation.openForNamed', {
                            id: item.id,
                            name: monitorName(item.subject.id),
                          })}
                          onClick={() => {
                            const match = /^incident:(\d+):(opened|recovered)$/.exec(item.id);
                            const id = match ? Number(match[1]) : NaN;
                            if (Number.isSafeInteger(id) && id > 0) setInvestigationId(id);
                          }}
                        >
                          {t('investigation.open')}
                        </Button>
                        {item.link ? (
                          <a className="underline" href={item.link}>
                            {monitorName(item.subject.id)}
                          </a>
                        ) : (
                          <Button
                            variant="link"
                            className="h-auto p-0"
                            onClick={() => {
                              const match = /^incident:(\d+):(opened|recovered)$/.exec(item.id);
                              if (match && /^\d+$/.test(item.subject.id))
                                setTarget({ monitorId: item.subject.id, incidentId: match[1]! });
                            }}
                          >
                            {t('operationalSummary.inspect', { id: item.subject.id })}
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </>
      ) : (
        <Button variant="outline" className="self-start" onClick={() => setEnabled(true)}>
          {t('operationalSummary.show')}
        </Button>
      )}
      <IncidentEvidenceDialog target={target} close={() => setTarget(null)} />
      <IncidentInvestigationDialog
        incidentId={investigationId}
        onClose={() => setInvestigationId(null)}
      />
    </section>
  );
}

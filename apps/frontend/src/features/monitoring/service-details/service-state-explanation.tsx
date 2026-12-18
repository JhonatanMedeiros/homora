import { Skeleton } from '@homora/ui/skeleton';
import { monitoring } from '@homora/contracts';
import { formatDateTime, formatNumber, t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { Panel } from './detail-parts';

const ageText = (seconds: number) =>
  seconds < 90
    ? t('explain.age.seconds', { count: formatNumber(seconds) })
    : t('explain.age.minutes', { count: formatNumber(Math.round(seconds / 60)) });

/** Why this monitor shows its state. The server decides the cause; this only words it. */
export function ServiceStateExplanation({ serviceId }: { serviceId: number }) {
  const query = useApiQuery(monitoring.stateExplanation, { params: { id: serviceId } });
  const data = query.data;
  return (
    <Panel title={t('explain.title')}>
      {query.isError ? (
        <p role="alert">{t('explain.error')}</p>
      ) : data ? (
        <>
          <p className="font-medium">{t(`explain.cause.${data.cause}`)}</p>
          <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
            {data.openAddress && (
              <>
                <dt className="text-muted-foreground">{t('explain.openAddress')}</dt>
                <dd className="font-mono break-all">{data.openAddress}</dd>
              </>
            )}
            <dt className="text-muted-foreground">{t('explain.target')}</dt>
            <dd className="font-mono break-all">{data.target ?? t('explain.noTarget')}</dd>
            <dt className="text-muted-foreground">{t('explain.source')}</dt>
            <dd>
              {data.source.kind === 'agent'
                ? t('explain.source.agent', { name: data.source.name })
                : t('explain.source.homora')}
            </dd>
            <dt className="text-muted-foreground">{t('explain.lastReading')}</dt>
            <dd>
              {data.observedAt && data.ageSeconds !== null
                ? t('explain.reading', {
                    time: formatDateTime(Date.parse(data.observedAt)),
                    age: ageText(data.ageSeconds),
                    interval: formatNumber(data.intervalSeconds),
                  })
                : t('explain.never')}
            </dd>
            {data.reading && (
              <>
                <dt className="text-muted-foreground">{t('explain.summaryReading')}</dt>
                <dd>
                  {t('explain.summaryReading.value', {
                    status: t(`explain.status.${data.reading.status}`),
                  })}
                </dd>
              </>
            )}
          </dl>
          <p className="text-xs text-muted-foreground">{t('explain.note')}</p>
        </>
      ) : (
        <Skeleton className="h-16 w-full" />
      )}
    </Panel>
  );
}

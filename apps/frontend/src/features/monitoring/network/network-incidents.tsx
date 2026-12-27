import { Link } from 'react-router';
import { widgetSources, type ResponseOf } from '@homora/contracts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { Skeleton } from '@homora/ui/skeleton';
import { LoadingRegion } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { reasonText } from '@/lib/failure-text';
import { formatDateTime, t } from '@/i18n';

type Incident = ResponseOf<typeof widgetSources.monitoring.incidents>['items'][number];

function IncidentRows({ items }: { items: Incident[] }) {
  if (items.length === 0)
    return <p className="text-sm text-muted-foreground">{t('network.incidents.empty')}</p>;
  return (
    <ul className="flex flex-col">
      {items.map((item) => (
        <li key={item.id} className="border-b last:border-0">
          <Link
            to={
              item.hasService
                ? `/services/${item.monitorId}`
                : item.isHeartbeat
                  ? '/manage/heartbeats'
                  : '/manage/probes'
            }
            className="flex min-h-11 flex-col justify-center rounded-md py-2 outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="font-medium break-words">{item.name}</span>
            <span className="text-xs text-muted-foreground">
              {[
                item.endedAt === null
                  ? t('network.incidents.ongoing', { time: formatDateTime(item.startedAt) })
                  : t('network.incidents.ended', {
                      start: formatDateTime(item.startedAt),
                      end: formatDateTime(item.endedAt),
                    }),
                reasonText(item.reason, item.httpStatus),
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function NetworkIncidents({ days }: { days: 7 | 30 }) {
  const { data, isError } = useApiQuery(
    widgetSources.monitoring.incidents,
    { query: { days: String(days), limit: '20' } },
    { refetchInterval: 60_000 },
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t('network.incidents')}
        </CardTitle>
        <CardDescription>{t('network.incidents.hint', { days })}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {isError && <p role="alert">{t('network.incidents.failed')}</p>}
        {data ? <IncidentRows items={data.items} /> : null}
        {!data && !isError && (
          <LoadingRegion label={t('common.loading')}>
            <Skeleton className="h-16 w-full" />
          </LoadingRegion>
        )}
        {data?.truncated && (
          <p className="text-xs text-muted-foreground">{t('network.incidents.more')}</p>
        )}
      </CardContent>
    </Card>
  );
}

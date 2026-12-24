import { Link } from 'react-router';
import { integrations, type Connection, type ResponseOf } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { Skeleton } from '@homora/ui/skeleton';
import { LoadingRegion } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { formatDateTime, t } from '@/i18n';
import { widgetStats } from '../connections/index';

/** The text of the test time; an unreadable or missing one is never replaced by the read time. */
function testedAt(data: unknown) {
  // Only an answer that carries the field is a test result.
  if (!data || typeof data !== 'object' || !('testedAt' in data)) return null;
  const value = data.testedAt;
  return typeof value === 'string' && !Number.isNaN(Date.parse(value))
    ? t('network.speed.testedAt', { time: formatDateTime(value) })
    : t('network.speed.testedAtUnknown');
}

/** The last answer of a connection; `failed` says a newer attempt did not work. */
function Reading({
  type,
  reading,
  failed,
}: {
  type: string;
  reading: ResponseOf<typeof integrations.data>;
  failed: boolean;
}) {
  const stats = widgetStats(type, reading.data);
  const times = [
    testedAt(reading.data),
    reading.checkedAt ? t('network.read', { time: formatDateTime(reading.checkedAt) }) : null,
  ];
  return (
    <>
      {failed && (
        <p role="alert" className="text-sm">
          {t('network.sourceStale')}
        </p>
      )}
      {stats ? (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">{stat.label}</dt>
              <dd className="font-mono text-lg break-words tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p role="alert" className="text-sm">
          {t('network.sourceInvalid')}
        </p>
      )}
      <p className="text-xs text-muted-foreground">{times.filter(Boolean).join(' · ')}</p>
    </>
  );
}

/** One connection, read on its own so that a failure leaves the others on screen. */
function Source({ connection }: { connection: Connection }) {
  const { data, isError } = useApiQuery(
    integrations.data,
    { params: { id: connection.id } },
    { refetchInterval: 60_000 },
  );
  return (
    <li className="flex min-w-0 flex-col gap-2 border-b pb-4 last:border-0 last:pb-0">
      <h3 className="font-medium break-words">{connection.name}</h3>
      {data ? <Reading type={connection.type} reading={data} failed={isError} /> : null}
      {!data && isError && (
        <p role="alert" className="text-sm">
          {t('network.sourceFailed')}
        </p>
      )}
      {!data && !isError && (
        <LoadingRegion label={t('common.loading')}>
          <Skeleton className="h-12 w-full" />
        </LoadingRegion>
      )}
    </li>
  );
}

function SourceList({ connections, empty }: { connections: Connection[]; empty: string }) {
  if (connections.length === 0)
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-sm text-muted-foreground">{empty}</p>
        <Button asChild variant="outline" className="pointer-coarse:h-11">
          <Link to="/manage/integrations">{t('network.addConnection')}</Link>
        </Button>
      </div>
    );
  return (
    <ul className="flex flex-col gap-4">
      {connections.map((connection) => (
        <Source key={connection.id} connection={connection} />
      ))}
    </ul>
  );
}

const sections = {
  controller: {
    capability: 'network-summary',
    title: 'network.controllers',
    hint: 'network.controllers.hint',
    empty: 'network.controllers.empty',
  },
  speed: {
    capability: 'speedtest-results',
    title: 'network.speed',
    hint: 'network.speed.hint',
    empty: 'network.speed.empty',
  },
} as const;

/** The connections whose integration declares what a section shows. */
export function NetworkSources({ kind }: { kind: keyof typeof sections }) {
  const list = useApiQuery(integrations.connections);
  const catalog = useApiQuery(integrations.catalog);
  const isError = list.isError || catalog.isError;
  const section = sections[kind];
  const types = new Set(
    catalog.data
      ?.filter((entry) => entry.capabilities.includes(section.capability))
      .map((entry) => entry.type),
  );
  const connections = catalog.data && list.data?.filter((connection) => types.has(connection.type));
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t(section.title)}
        </CardTitle>
        <CardDescription>{t(section.hint)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isError && <p role="alert">{t('network.connectionsFailed')}</p>}
        {connections ? <SourceList connections={connections} empty={t(section.empty)} /> : null}
        {!connections && !isError && (
          <LoadingRegion label={t('common.loading')}>
            <Skeleton className="h-16 w-full" />
          </LoadingRegion>
        )}
      </CardContent>
    </Card>
  );
}

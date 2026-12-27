import { Link } from 'react-router';
import { integrations, type Connection } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { Skeleton } from '@homora/ui/skeleton';
import { LoadingRegion } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { useCapableConnections } from './capable-connections';
import { SourceReading } from './source-reading';

/** One connection, read on its own so that a failure leaves the others on screen. */
function Source({ connection, dense }: { connection: Connection; dense: boolean }) {
  const { data, isError } = useApiQuery(
    integrations.data,
    { params: { id: connection.id } },
    { refetchInterval: 60_000 },
  );
  return (
    <li className="flex min-w-0 flex-col gap-2 border-b pb-4 last:border-0 last:pb-0">
      <h3 className="font-medium break-words">{connection.name}</h3>
      {data ? (
        <SourceReading type={connection.type} reading={data} failed={isError} dense={dense} />
      ) : null}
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

function SourceList({
  connections,
  empty,
  dense,
}: {
  connections: Connection[];
  empty: string;
  dense: boolean;
}) {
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
        <Source key={connection.id} connection={connection} dense={dense} />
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
export function NetworkSources({
  kind,
  dense = false,
}: {
  kind: keyof typeof sections;
  dense?: boolean;
}) {
  const section = sections[kind];
  const { connections, isError } = useCapableConnections(section.capability);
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
        {connections ? (
          <SourceList connections={connections} empty={t(section.empty)} dense={dense} />
        ) : null}
        {!connections && !isError && (
          <LoadingRegion label={t('common.loading')}>
            <Skeleton className="h-16 w-full" />
          </LoadingRegion>
        )}
      </CardContent>
    </Card>
  );
}

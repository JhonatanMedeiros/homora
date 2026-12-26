/**
 * The ports each router declares, as a list by name: what it reports of link, speed and role, and
 * never where a port sits on the box, which no source says.
 */
import { integrations, type Connection } from '@homora/contracts';
import { parseRouterPorts, type RouterPort, type RouterPorts } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { Skeleton } from '@homora/ui/skeleton';
import { LoadingRegion } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { formatDateTime, formatNumber, t, tOr } from '@/i18n';
import { useCapableConnections } from './capable-connections';
import { PortGlyph } from './port-glyph';

const speed = (mbps: number) =>
  mbps >= 1000
    ? `${formatNumber(mbps / 1000, { maximumFractionDigits: 1 })}\u00A0Gbps`
    : `${formatNumber(mbps)}\u00A0Mbps`;

function Port({ port }: { port: RouterPort }) {
  return (
    <li className="flex min-w-0 items-center gap-3 rounded-lg border p-3">
      <PortGlyph state={port.state} />
      <span className="flex min-w-0 flex-col">
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="font-mono font-medium break-all">{port.name}</span>
          {port.role ? <Badge variant="outline">{port.role.toUpperCase()}</Badge> : null}
        </span>
        <span className="text-sm">{t(`network.ports.state.${port.state}`)}</span>
        {port.state === 'link' ? (
          <span className="text-xs text-muted-foreground">
            {port.speedMbps === null ? t('network.ports.speedUnknown') : speed(port.speedMbps)}
          </span>
        ) : null}
      </span>
    </li>
  );
}

/** Why there is no list, in the words of the integration when it has them. */
function unlisted(type: string, status: Exclude<RouterPorts['status'], 'ok'>) {
  return tOr(`${type}.ports.${status}`, t(`network.ports.${status}`));
}

function Ports({ type, ports }: { type: string; ports: RouterPorts }) {
  if (ports.status !== 'ok')
    return <p className="text-sm break-words">{unlisted(type, ports.status)}</p>;
  return (
    <>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-2 p-0">
        {ports.ports.map((port) => (
          <Port key={port.name} port={port} />
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">{t('network.ports.note')}</p>
    </>
  );
}

function RouterPortsCard({ connection }: { connection: Connection }) {
  // The same query as the summary below, so the router is read no more often for this.
  const { data, isError } = useApiQuery(
    integrations.data,
    { params: { id: connection.id } },
    { refetchInterval: 60_000 },
  );
  const answer: unknown = data?.data;
  const ports = parseRouterPorts(
    answer && typeof answer === 'object' && 'routerPorts' in answer ? answer.routerPorts : null,
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t('network.ports')}
        </CardTitle>
        <CardDescription className="break-words">{connection.name}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {data && isError ? (
          <p role="alert" className="text-sm">
            {t('network.sourceStale')}
          </p>
        ) : null}
        {data && ports ? <Ports type={connection.type} ports={ports} /> : null}
        {data && !ports ? (
          <p role="alert" className="text-sm">
            {t('network.sourceInvalid')}
          </p>
        ) : null}
        {!data && isError ? (
          <p role="alert" className="text-sm">
            {t('network.sourceFailed')}
          </p>
        ) : null}
        {!data && !isError ? (
          <LoadingRegion label={t('common.loading')}>
            <Skeleton className="h-20 w-full" />
          </LoadingRegion>
        ) : null}
        {data?.checkedAt ? (
          <p className="text-xs text-muted-foreground">
            {t('network.read', { time: formatDateTime(data.checkedAt) })}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

/** One card for each connection that can report ports; nothing without one. */
export function RouterPortsCards() {
  const { connections } = useCapableConnections('router-ports');
  return connections?.map((connection) => (
    <RouterPortsCard key={connection.id} connection={connection} />
  ));
}

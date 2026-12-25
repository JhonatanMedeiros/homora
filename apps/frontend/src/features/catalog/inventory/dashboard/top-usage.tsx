/** Which clients moved the most in the last day, one source at a time and never added up. */
import { Link } from 'react-router';
import { networkConsumerRoutes, type Consumer, type ConsumerSource } from '@homora/contracts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { formatBytes } from '@/lib/data-units';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { DeviceIcon, devicePath, sourcePollMs } from '../devices/index';
import { Loaded } from '../section';

const SHOWN = 5;

const total = (consumer: Consumer) => consumer.downloadBytes + consumer.uploadBytes;

function Row({ consumer, max }: { consumer: Consumer; max: number }) {
  const name = consumer.device?.name ?? consumer.hostname ?? consumer.mac ?? t('netdev.unnamed');
  return (
    <li className="relative flex min-w-0 items-center gap-2.5 pointer-coarse:min-h-11">
      <DeviceIcon
        icon={consumer.device?.icon ?? ''}
        name={name}
        link={consumer.device?.linkType ?? 'unknown'}
        type={consumer.device?.deviceType ?? null}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-h-5 items-baseline justify-between gap-2">
          {consumer.device ? (
            <Link
              to={devicePath(consumer.device.uid)}
              className="truncate rounded-sm outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              {name}
            </Link>
          ) : (
            <span className="truncate">{name}</span>
          )}
          <span className="shrink-0 font-mono text-xs tabular-nums">
            {formatBytes(total(consumer))}
          </span>
        </span>
        <span aria-hidden="true" className="h-1 rounded-full bg-muted">
          <span
            className="block h-1 rounded-full bg-primary"
            style={{ width: `${max === 0 ? 0 : (total(consumer) / max) * 100}%` }}
          />
        </span>
      </span>
    </li>
  );
}

function Sources({ sources }: { sources: readonly ConsumerSource[] }) {
  if (sources.length === 0)
    return <p className="text-sm text-muted-foreground">{t('netconsumers.noSource')}</p>;
  const measured = sources.filter((source) => source.state === 'measured');
  if (measured.length === 0) {
    const [first] = sources;
    return (
      <p className="text-sm text-muted-foreground">
        {`${first!.name}: ${t(`netconsumers.${first!.state as 'off'}`)}`}
      </p>
    );
  }
  return measured.map((source) => (
    <div key={source.connectionId} className="flex flex-col gap-2">
      <p className="m-0 text-xs text-muted-foreground">
        {[source.name, source.collection?.current === false ? t('netdash.old') : '']
          .filter(Boolean)
          .join(' · ')}
      </p>
      <ol
        aria-label={t('netconsumers.list', { name: source.name })}
        className="m-0 flex list-none flex-col gap-3 p-0 text-sm"
      >
        {source.items.slice(0, SHOWN).map((consumer) => (
          <Row key={consumer.id} consumer={consumer} max={total(source.items[0]!)} />
        ))}
      </ol>
    </div>
  ));
}

export function TopUsage() {
  const consumers = useApiQuery(
    networkConsumerRoutes.list,
    { query: { period: '24h' } },
    { refetchInterval: sourcePollMs },
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t('netdash.top')}
        </CardTitle>
        <CardDescription>{t('netdash.topHint')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {consumers.data && consumers.isError ? (
          <p role="alert" className="text-sm">
            {t('netdash.stale')}
          </p>
        ) : null}
        <Loaded query={consumers} failure={t('netconsumers.loadError')}>
          {({ sources }) => <Sources sources={sources} />}
        </Loaded>
      </CardContent>
    </Card>
  );
}

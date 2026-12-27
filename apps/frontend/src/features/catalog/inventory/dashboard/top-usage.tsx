/** Which clients moved the most in the last day, one source at a time and never added up. */
import { Link } from 'react-router';
import { networkConsumerRoutes, type Consumer, type ConsumerSource } from '@homora/contracts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { DeviceArt } from '@/components/device-art';
import { ServiceIcon } from '@/components/service-icon';
import { formatBytes } from '@/lib/data-units';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { devicePath, sourcePollMs } from '../devices/index';
import { Loaded } from '../section';

const SHOWN = 6;

const total = (consumer: Consumer) => consumer.downloadBytes + consumer.uploadBytes;

/** The tile fills from the bottom in proportion to the first one, which fills it whole. */
function Tile({ consumer, max }: { consumer: Consumer; max: number }) {
  const name = consumer.device?.name ?? consumer.hostname ?? consumer.mac ?? t('netdev.unnamed');
  const share = max === 0 ? 0 : (total(consumer) / max) * 100;
  return (
    <li className="relative flex min-w-0 flex-col items-center gap-1.5">
      <span className="font-mono text-xs font-semibold tabular-nums">
        {formatBytes(total(consumer))}
      </span>
      <span className="relative grid h-24 w-full place-items-center overflow-hidden rounded-xl bg-muted">
        {share > 0 ? (
          <span
            aria-hidden="true"
            data-share={Math.round(share)}
            className="absolute inset-x-0 bottom-0 border-t-2 border-primary bg-primary/15"
            style={{ height: `${share}%` }}
          />
        ) : null}
        <span className="relative grid size-16 place-items-center [&_img]:size-10">
          {consumer.device?.icon ? (
            <ServiceIcon icon={consumer.device.icon} name={name} />
          ) : (
            <DeviceArt kind={consumer.device?.deviceType ?? 'unknown'} className="size-16" />
          )}
        </span>
      </span>
      {consumer.device ? (
        <Link
          to={devicePath(consumer.device.uid)}
          className="line-clamp-2 max-w-full rounded-sm text-center break-words outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {name}
        </Link>
      ) : (
        <span className="line-clamp-2 max-w-full text-center break-words">{name}</span>
      )}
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
        className="m-0 grid list-none grid-cols-3 gap-3 p-0 text-sm lg:grid-cols-6"
      >
        {source.items.slice(0, SHOWN).map((consumer) => (
          <Tile key={consumer.id} consumer={consumer} max={total(source.items[0]!)} />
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

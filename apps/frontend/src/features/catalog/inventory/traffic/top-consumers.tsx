/** The clients that moved the most data, only from sources a person allowed to report clients. */
import { useState } from 'react';
import { Link } from 'react-router';
import { networkConsumerRoutes, type Consumer, type ConsumerSource } from '@homora/contracts';
import { CONSUMER_PERIODS, type ConsumerPeriod } from '@homora/shared';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { formatBytes } from '@/lib/data-units';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { CollectionStatus, Consent, DeviceIcon, devicePath, sourcePollMs } from '../devices/index';
import { Loaded, Section } from '../section';

const moved = (consumer: Consumer) => consumer.downloadBytes + consumer.uploadBytes;

/** The bar compares with the largest of the same source, which comes first. */
function Item({ consumer, max }: { consumer: Consumer; max: number }) {
  const name = consumer.hostname ?? consumer.mac ?? t('netdev.unnamed');
  const down = formatBytes(consumer.downloadBytes);
  const up = formatBytes(consumer.uploadBytes);
  return (
    <li className="flex min-w-0 items-center gap-2.5">
      <DeviceIcon
        icon={consumer.device?.icon ?? ''}
        name={consumer.device?.name ?? name}
        type={consumer.device?.deviceType ?? null}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="min-w-0 break-words">
            {consumer.device ? (
              <Link className="underline underline-offset-4" to={devicePath(consumer.device.uid)}>
                {consumer.device.name}
              </Link>
            ) : (
              name
            )}
          </span>
          <span className="font-mono text-xs tabular-nums">
            <span aria-hidden="true">
              ↓ {down} <span className="text-muted-foreground">↑ {up}</span>
            </span>
            <span className="sr-only">{t('netconsumers.amounts', { down, up })}</span>
          </span>
        </div>
        <span aria-hidden="true" className="h-1.5 rounded-full bg-muted">
          <span
            className="block h-1.5 rounded-full bg-accent-text"
            style={{ width: `${max === 0 ? 0 : (moved(consumer) / max) * 100}%` }}
          />
        </span>
      </div>
    </li>
  );
}

function Source({ source }: { source: ConsumerSource }) {
  return (
    <li className="flex min-w-0 flex-col gap-2 border-b pb-3 last:border-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium break-words">{source.name}</h3>
        <Consent source={source} />
      </div>
      {source.individual && source.collects ? (
        <CollectionStatus collection={source.collection} />
      ) : null}
      {source.state === 'measured' ? (
        <>
          <ol
            aria-label={t('netconsumers.list', { name: source.name })}
            className="m-0 flex list-none flex-col gap-3 p-0 text-sm"
          >
            {source.items.map((consumer) => (
              <Item
                key={consumer.id}
                consumer={consumer}
                max={Math.max(...source.items.map((item) => moved(item)))}
              />
            ))}
          </ol>
          {source.clients > source.items.length ? (
            <p className="text-xs text-muted-foreground">
              {t('netconsumers.more', { shown: source.items.length, total: source.clients })}
            </p>
          ) : null}
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{t(`netconsumers.${source.state}`)}</p>
      )}
    </li>
  );
}

export function TopConsumers() {
  const [period, setPeriod] = useState<ConsumerPeriod>('24h');
  const consumers = useApiQuery(
    networkConsumerRoutes.list,
    { query: { period } },
    { refetchInterval: sourcePollMs },
  );
  return (
    <Section title={t('netconsumers.title')}>
      <p className="text-sm text-muted-foreground">{t('netconsumers.hint')}</p>
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={1}
        value={period}
        onValueChange={(value) => value && setPeriod(value as ConsumerPeriod)}
        aria-label={t('netconsumers.period')}
        className="max-w-full flex-wrap"
      >
        {CONSUMER_PERIODS.map((item) => (
          <ToggleGroupItem key={item} value={item} className="pointer-coarse:h-11">
            {t(`nettraffic.period.${item}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Loaded query={consumers} failure={t('netconsumers.loadError')}>
        {({ sources }) =>
          sources.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('netconsumers.noSource')}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {sources.map((source) => (
                <Source key={source.connectionId} source={source} />
              ))}
            </ul>
          )
        }
      </Loaded>
    </Section>
  );
}

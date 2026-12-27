import type { integrations, ResponseOf } from '@homora/contracts';
import { cn } from '@homora/ui/lib/utils';
import { formatDateTime, t } from '@/i18n';
import { widgetStats } from '../connections/index';
import { testedAt } from './tested-at';

/** The last answer of a connection; `failed` says a newer attempt did not work. */
export function SourceReading({
  type,
  reading,
  failed,
  dense = false,
}: {
  type: string;
  reading: ResponseOf<typeof integrations.data>;
  failed: boolean;
  /** Each figure beside its name, where the summary supports what is already on screen. */
  dense?: boolean;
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
        <dl
          className={
            dense
              ? 'm-0 flex flex-wrap gap-x-4 gap-y-1 text-sm'
              : 'grid grid-cols-2 gap-3 sm:grid-cols-3'
          }
        >
          {stats.map((stat) => (
            <div key={stat.label} className={dense ? 'flex min-w-0 gap-1.5' : 'min-w-0'}>
              <dt className={dense ? 'text-muted-foreground' : 'text-xs text-muted-foreground'}>
                {stat.label}
              </dt>
              <dd className={cn('font-mono break-words tabular-nums', !dense && 'text-lg')}>
                {stat.value}
              </dd>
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

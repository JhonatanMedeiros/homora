import type { integrations, ResponseOf } from '@homora/contracts';
import { formatDateTime, t } from '@/i18n';
import { widgetStats } from '../connections/index';
import { testedAt } from './tested-at';

/** The last answer of a connection; `failed` says a newer attempt did not work. */
export function SourceReading({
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

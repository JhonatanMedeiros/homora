/** How the last collection of a source went: how old it is and what it does not cover. */
import type { DeviceCollection } from '@homora/contracts';
import { DEVICE_LIMITS } from '@homora/shared';
import { formatDateTime, t } from '@/i18n';

export function CollectionStatus({ collection }: { collection: DeviceCollection | null }) {
  if (!collection)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        {t('netdev.collection.waiting')}
      </p>
    );
  const { failure, reading, current } = collection;
  return (
    <div className="flex flex-col gap-1">
      {failure === 'turned-off' ? (
        <p role="status" className="text-sm break-words">
          {t('netdev.collection.failure.turned-off')}
        </p>
      ) : failure ? (
        <p role="alert" className="text-sm break-words">
          {t('netdev.collection.failed', {
            reason: t(`netdev.collection.failure.${failure}`),
            time: formatDateTime(collection.attemptedAt),
          })}
        </p>
      ) : null}
      {reading ? (
        <p className="text-xs text-muted-foreground">
          {t(current ? 'netdev.collection.read' : 'netdev.collection.old', {
            time: formatDateTime(reading.observedAt),
          })}
        </p>
      ) : null}
      {reading && reading.gaps.length > 0 ? (
        <div className="text-sm">
          <p>{t('netdev.collection.partial')}</p>
          <ul className="list-disc pl-5 text-muted-foreground">
            {reading.gaps.map((gap) => (
              <li key={gap} className="break-words">
                {t(`netdev.collection.gap.${gap}`, { limit: DEVICE_LIMITS.unlinked })}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

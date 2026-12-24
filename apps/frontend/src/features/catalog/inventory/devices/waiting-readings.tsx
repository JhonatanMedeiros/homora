/** Items a source reports that no person has linked to a record yet. */
import { Button } from '@homora/ui/button';
import type { ReactNode } from 'react';
import type { DeviceSighting } from '@homora/contracts';
import { formatDateTime, t } from '@/i18n';
import { Section } from '../section';

/** The facts of one reading on a line; a missing one is left out, never guessed. */
export function ReadingFacts({ sighting }: { sighting: DeviceSighting }) {
  const network = sighting.network?.name ?? t('netdev.noNetwork');
  return (
    <p className="text-sm break-words text-muted-foreground">
      {[
        sighting.address ? `${sighting.address} (${network})` : '',
        sighting.mac ?? '',
        sighting.randomized ? t('netdev.randomized') : '',
        t(sighting.presence ? 'netdev.reading.connected' : 'netdev.reading.listed'),
      ]
        .filter(Boolean)
        .join(' · ')}
    </p>
  );
}

const SHOWN = 20;

export function WaitingReadings({
  items,
  action,
}: {
  items: readonly DeviceSighting[];
  action: (sighting: DeviceSighting) => ReactNode;
}) {
  if (items.length === 0) return null;
  return (
    <Section title={t('netdev.waiting')}>
      <p className="text-sm text-muted-foreground">{t('netdev.waitingHint')}</p>
      <ul className="flex flex-col divide-y">
        {items.slice(0, SHOWN).map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="min-w-0">
              <p className="font-medium break-words">{item.hostname ?? t('netdev.unnamed')}</p>
              <ReadingFacts sighting={item} />
              <p className="text-xs text-muted-foreground">
                {t('netdev.seen', {
                  time: formatDateTime(item.lastSeenAt),
                  source: item.source.name,
                })}
              </p>
            </div>
            {action(item)}
          </li>
        ))}
      </ul>
      {items.length > SHOWN ? (
        <p className="text-sm text-muted-foreground">
          {t('netdev.records', { count: items.length })}
        </p>
      ) : null}
    </Section>
  );
}

export function LinkButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      className="pointer-coarse:h-11"
      disabled={disabled}
      onClick={onClick}
    >
      {t('netdev.linkHere')}
    </Button>
  );
}

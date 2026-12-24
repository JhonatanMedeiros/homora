/** Items a source reports that no person has linked to a record yet. */
import { Button } from '@homora/ui/button';
import { useState, type ReactNode } from 'react';
import type { DeviceSighting } from '@homora/contracts';
import { formatDateTime, t } from '@/i18n';
import { Section } from '../section';
import { bandName, signalText } from './device-text';

/** The facts of one reading on a line; a missing one is left out, never guessed. */
export function ReadingFacts({ sighting }: { sighting: DeviceSighting }) {
  const network = sighting.network?.name ?? t('netdev.noNetwork');
  return (
    <p className="text-sm break-words text-muted-foreground">
      {[
        sighting.address ? `${sighting.address} (${network})` : '',
        sighting.mac ?? '',
        sighting.randomized ? t('netdev.randomized') : '',
        sighting.accessPoint ? t('netdev.reading.accessPoint', { name: sighting.accessPoint }) : '',
        sighting.band ? bandName(sighting.band) : '',
        signalText(sighting),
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
  const [shown, setShown] = useState(SHOWN);
  if (items.length === 0) return null;
  return (
    <Section title={t('netdev.waiting')}>
      <p className="text-sm text-muted-foreground">{t('netdev.waitingHint')}</p>
      <ul className="flex flex-col divide-y">
        {items.slice(0, shown).map((item) => (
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
      {items.length > shown ? (
        <Button
          type="button"
          variant="outline"
          className="self-start pointer-coarse:h-11"
          onClick={() => setShown((count) => count + SHOWN)}
        >
          {t('netdev.showMore', { count: items.length - shown })}
        </Button>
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

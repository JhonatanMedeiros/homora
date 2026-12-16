import type { Asset, AssetHistory } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n/index';
import { formatDay } from '../labels';
import { PartyName } from './parts-section';
import { Section } from '../section';

/** Installations and removals this record took part in, newest first. */
export function TimelineSection({ asset, history }: { asset: Asset; history: AssetHistory }) {
  const events = history.installations
    .flatMap((stay) => [
      { key: `${stay.id}-in`, on: stay.installedOn, stay, out: false },
      ...(stay.removedOn ? [{ key: `${stay.id}-out`, on: stay.removedOn, stay, out: true }] : []),
    ])
    .sort((a, b) => b.on.localeCompare(a.on) || b.stay.id - a.stay.id);
  return (
    <Section title={t('inventory.timeline.title')}>
      {events.length === 0 ? <EmptyNote>{t('inventory.timeline.empty')}</EmptyNote> : null}
      <ol className="flex flex-col gap-2">
        {events.map(({ key, on, stay, out }) => {
          const asPart = stay.component.uid === asset.uid;
          const verb = out
            ? t(asPart ? 'inventory.timeline.removedFrom' : 'inventory.timeline.removed')
            : t(asPart ? 'inventory.timeline.installedIn' : 'inventory.timeline.installed');
          return (
            <li key={key} className="flex flex-wrap items-center gap-x-2">
              <span className="text-muted-foreground">{formatDay(on)}</span>
              <span>{verb}</span>
              <PartyName party={asPart ? stay.host : stay.component} />
              {stay.slot ? <span className="text-muted-foreground">({stay.slot})</span> : null}
              {!out && stay.note ? (
                <span className="text-muted-foreground">— {stay.note}</span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </Section>
  );
}

import type { SubnetDetail } from '@homora/contracts';
import { t } from '@/i18n';
import { Section } from './section';

/** How many gaps are listed; a fragmented large subnet has too many to read. */
const GAPS_SHOWN = 100;

export function Gaps({ gaps }: { gaps: SubnetDetail['unrecorded'] }) {
  return (
    <Section title={t('inventory.ipam.unrecorded')}>
      <p className="text-sm text-muted-foreground">{t('inventory.ipam.unrecordedHint')}</p>
      <ul className="flex flex-col gap-1 font-mono text-sm">
        {gaps.slice(0, GAPS_SHOWN).map((gap) => (
          <li key={gap.from} className="break-all">
            {gap.from === gap.to ? gap.from : `${gap.from} – ${gap.to}`} ({gap.size})
          </li>
        ))}
      </ul>
      {gaps.length > GAPS_SHOWN ? (
        <p className="text-sm">
          {t('inventory.ipam.moreGaps', { count: gaps.length - GAPS_SHOWN })}
        </p>
      ) : null}
    </Section>
  );
}

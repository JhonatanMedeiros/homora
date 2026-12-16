import { Link } from 'react-router';
import type { Asset, Installation } from '@homora/contracts';
import { EmptyNote } from '@/components/empty-note';
import { t } from '@/i18n/index';
import { formatDay } from '../labels';
import { InstallPart, MovePart, RemovePart, ReplacePart } from './part-actions';
import { assetPath } from '../paths';
import { Section } from '../section';
import { TOUCH_LINK } from '../link-class';

export function PartyName({ party }: { party: Installation['host'] }) {
  if (!party.uid) return <span>{t('inventory.parts.deleted', { name: party.name })}</span>;
  return (
    <Link className={`underline underline-offset-4 ${TOUCH_LINK}`} to={assetPath(party.uid)}>
      {party.name}
    </Link>
  );
}

/** The parts inside this record now. */
export function PartsSection({
  asset,
  installations,
}: {
  asset: Asset;
  installations: readonly Installation[];
}) {
  const inside = installations.filter(
    (stay) => stay.removedOn === null && stay.host.uid === asset.uid,
  );
  const open = !asset.archived && asset.lifecycle !== 'retired';
  return (
    <Section
      title={t('inventory.parts.title')}
      actions={open ? <InstallPart host={asset} /> : undefined}
    >
      {inside.length === 0 ? <EmptyNote>{t('inventory.parts.empty')}</EmptyNote> : null}
      <ul className="flex flex-col divide-y">
        {inside.map((stay) => (
          <li key={stay.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="min-w-0">
              <PartyName party={stay.component} />
              <span className="block text-sm text-muted-foreground">
                {[stay.slot, t('inventory.parts.since', { date: formatDay(stay.installedOn) })]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
            {stay.component.uid ? (
              <div className="flex flex-wrap gap-2">
                {open ? <ReplacePart host={asset} stay={stay} /> : null}
                <RemovePart stay={stay} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** Where a part is, with the change that moves it. */
export function HostSection({ asset }: { asset: Asset }) {
  return (
    <Section
      title={t('inventory.parts.host')}
      actions={asset.archived ? undefined : <MovePart part={asset} />}
    >
      {asset.installedIn ? (
        <PartyName party={asset.installedIn} />
      ) : (
        <EmptyNote>{t('inventory.parts.spareStock')}</EmptyNote>
      )}
    </Section>
  );
}

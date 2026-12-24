/** What limits the picture: no source, collection off, a reading that is old, partial or failed. */
import type { Topology } from '@homora/contracts';
import { formatShortDateTime, t } from '@/i18n';

function sourceText(source: Topology['sources'][number]) {
  const time = source.observedAt === null ? '' : formatShortDateTime(source.observedAt);
  return [
    t(`topo.source.${source.state}`, { source: source.name, time }),
    source.partial && source.state !== 'off' ? t('topo.source.partial') : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function TopologyNotes({ data }: { data: Topology }) {
  if (data.view === 'services') return null;
  return (
    <div className="flex flex-col gap-1 text-sm text-muted-foreground">
      {data.sources.length === 0 ? <p>{t('topo.noSource')}</p> : null}
      {data.sources.map((source) => (
        <p key={source.connectionId} className="break-words">
          {sourceText(source)}
        </p>
      ))}
      {data.ambiguousAddresses > 0 ? (
        <p>{t('topo.ambiguous', { count: data.ambiguousAddresses })}</p>
      ) : null}
    </div>
  );
}

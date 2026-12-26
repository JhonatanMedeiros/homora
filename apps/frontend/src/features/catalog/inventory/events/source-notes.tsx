/**
 * What limits the list: no source, collection off, or a source not read yet. Incidents come from
 * Homora's monitoring, so under their filters sources limit nothing.
 */
import { Link } from 'react-router';
import type { NetworkEventSource } from '@homora/contracts';
import { isIncidentCategory, type NetworkEventCategory } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { formatShortDateTime, t } from '@/i18n';
import { Section } from '../section';
import { InternetNote } from './internet-note';

export function SourceNotes({
  sources,
  category,
}: {
  sources: readonly NetworkEventSource[];
  category?: NetworkEventCategory;
}) {
  if (isIncidentCategory(category)) return category === 'internet' ? <InternetNote /> : null;
  const consented = sources.filter((source) => source.consented);
  if (consented.length === 0) {
    const none = sources.length === 0;
    return (
      <Section title={t(none ? 'netevents.noSourceTitle' : 'netevents.offTitle')}>
        <p className="text-sm text-muted-foreground">
          {t(none ? 'netevents.noSource' : 'netevents.off')}
        </p>
        <Button asChild variant="outline" className="self-start pointer-coarse:h-11">
          <Link to={none ? '/manage/integrations' : '/network/devices'}>
            {t(none ? 'netevents.addConnection' : 'netevents.openDevices')}
          </Link>
        </Button>
      </Section>
    );
  }
  return (
    <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
      {consented.map((source) => (
        <li key={source.connectionId} className="break-words">
          {source.since === null
            ? t('netevents.waiting', { source: source.name })
            : t('netevents.since', {
                source: source.name,
                time: formatShortDateTime(source.since),
              })}
        </li>
      ))}
    </ul>
  );
}

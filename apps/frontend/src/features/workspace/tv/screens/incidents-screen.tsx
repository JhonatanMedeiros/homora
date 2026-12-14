import { formatDuration } from '@/lib/failure-text';
import { formatShortDateTime, t } from '@/i18n';
import type { ScreenProps } from './screen-props';
import { Panel } from './parts';

export function IncidentsScreen({ view, now }: ScreenProps) {
  const incidents = view.incidents ?? [];
  if (incidents.length === 0)
    return (
      <Panel>
        <p>{t('tv.incidents.none')}</p>
      </Panel>
    );
  return incidents.map((incident) => (
    <Panel key={incident.id} className="flex flex-col gap-1">
      <p className="text-xl font-semibold">{incident.name ?? t('tv.incidents.unnamed')}</p>
      <p className="text-sm text-muted-foreground">
        {t(incident.origin === 'manual' ? 'tv.incidents.reported' : 'tv.incidents.detected')} ·{' '}
        {t('tv.incidents.since', {
          time: formatShortDateTime(incident.startedAt),
          duration: formatDuration(now - incident.startedAt),
        })}
      </p>
    </Panel>
  ));
}

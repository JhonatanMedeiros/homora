import type { Incident } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { formatShortDateTime, t } from '@/i18n';
import { formatDuration, reasonText } from '@/lib/failure-text';
import { IncidentKnowledgeAction } from '../knowledge/incident-knowledge-action';
import { IncidentStateBadges } from './incident-row-parts';

function IncidentRow({
  incident,
  readAt,
  onOpen,
}: {
  incident: Incident;
  readAt: number;
  onOpen: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
      <div className="min-w-0 flex-1 basis-40">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm">{formatShortDateTime(incident.startedAt)}</span>
          <IncidentStateBadges incident={incident} />
        </div>
        <p className="text-sm text-muted-foreground">
          {reasonText(incident.reason, incident.httpStatus)} ·{' '}
          {formatDuration((incident.endedAt ?? readAt) - incident.startedAt)}
        </p>
      </div>
      <Button
        variant="outline"
        size="sm"
        aria-label={t('incident.updates.actionFor', { id: incident.id })}
        onClick={onOpen}
      >
        {t('incident.updates.action')}
      </Button>
      <IncidentKnowledgeAction incident={incident} />
    </li>
  );
}

/** The incidents of a monitor, newest first; open ones are measured up to `readAt`. */
export function MonitorIncidentList({
  incidents,
  readAt,
  onOpen,
}: {
  incidents: Incident[];
  readAt: number;
  onOpen: (id: number) => void;
}) {
  if (incidents.length === 0) return <p className="text-muted-foreground">{t('incidents.none')}</p>;
  return (
    <ul className="flex flex-col divide-y rounded-md border">
      {incidents.map((incident) => (
        <IncidentRow
          key={incident.id}
          incident={incident}
          readAt={readAt}
          onOpen={() => onOpen(incident.id)}
        />
      ))}
    </ul>
  );
}

import type { Incident } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { IncidentKnowledgeAction } from '../knowledge/incident-knowledge-action';

/** Open or recovered, and whether a person reported it. */
export function IncidentStateBadges({ incident }: { incident: Incident }) {
  return (
    <div className="flex flex-wrap gap-1">
      <Badge variant={incident.endedAt === null ? 'destructive' : 'secondary'}>
        {incident.endedAt === null ? t('detail.incidents.open') : t('detail.incidents.recovered')}
      </Badge>
      {incident.origin === 'manual' && <Badge variant="outline">{t('incident.reported')}</Badge>}
    </div>
  );
}

/** Updates for every incident; investigation only for measured ones, since nothing else was measured. */
export function IncidentActions({
  incident,
  onUpdates,
  onInvestigate,
}: {
  incident: Incident;
  onUpdates: () => void;
  onInvestigate: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button
        variant="outline"
        size="sm"
        aria-label={t('incident.updates.actionFor', { id: incident.id })}
        onClick={onUpdates}
      >
        {t('incident.updates.action')}
      </Button>
      {incident.origin !== 'manual' && (
        <Button
          variant="outline"
          size="sm"
          aria-label={t('investigation.openFor', { id: incident.id })}
          onClick={onInvestigate}
        >
          {t('investigation.open')}
        </Button>
      )}
      <IncidentKnowledgeAction incident={incident} />
    </div>
  );
}

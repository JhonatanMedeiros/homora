import type { Incident } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { KnowledgeLink } from '../knowledge-link';
import { incidentPath } from '../paths';
import { useDocumentedIncidents } from '../use-documented';

/** What Knowledge offers on an incident: record, read, or look for past solutions. */
export function IncidentKnowledgeAction({ incident }: { incident: Incident }) {
  const documented = useDocumentedIncidents(incident.serviceId).has(incident.id);
  const open = incident.endedAt === null;
  const [label, name] = open
    ? (['knowledge.past', 'knowledge.pastFor'] as const)
    : documented
      ? (['knowledge.view', 'knowledge.viewFor'] as const)
      : (['knowledge.record', 'knowledge.recordFor'] as const);
  return (
    <Button asChild variant="outline" size="sm">
      <KnowledgeLink to={incidentPath(incident.id)} aria-label={t(name, { id: incident.id })}>
        {t(label)}
      </KnowledgeLink>
    </Button>
  );
}

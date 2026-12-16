import { knowledge } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { IncidentChecklists } from './incident-checklists';
import { IncidentFactList } from '../incident-facts';
import { QueryState } from '../query-state';
import { IncidentSolution } from './incident-solution';
import { Section } from '../section';
import { SimilarIncidents } from './similar-incidents';

/** One incident seen from Knowledge: what was recorded and what was done about it. */
export function IncidentKnowledgeView({ incidentId }: { incidentId: number }) {
  const query = useApiQuery(knowledge.incident, { params: { incidentId } });
  const data = query.data;
  if (!data) return <QueryState query={query} />;
  const { incident, resolution } = data;
  return (
    <>
      <PageHeader title={t('knowledge.incidentTitle', { name: incident.monitorName })} />
      <IncidentFactList facts={incident} />
      <Section title={t('knowledge.solution')}>
        <IncidentSolution incident={incident} resolution={resolution} />
      </Section>
      <SimilarIncidents incidentId={incidentId} />
      <IncidentChecklists incidentId={incidentId} />
    </>
  );
}

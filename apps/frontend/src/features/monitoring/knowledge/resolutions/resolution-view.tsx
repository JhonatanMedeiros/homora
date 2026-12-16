import { knowledge } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { IncidentFactList } from '../incident-context/index';
import { MakeRunbookLink } from '../make-runbook-link';
import { QueryState } from '../query-state';
import { ResolutionRecord } from './resolution-record';
import { Section } from '../section';

/** One recorded solution by itself, which still reads when its incident is gone. */
export function ResolutionView({ id, onDeleted }: { id: number; onDeleted: () => void }) {
  const query = useApiQuery(knowledge.resolution, { params: { id } });
  const resolution = query.data;
  if (!resolution) return <QueryState query={query} />;
  const missing = resolution.incidentId === null || resolution.monitor.id === null;
  return (
    <>
      <PageHeader
        title={t('knowledge.incidentTitle', { name: resolution.monitor.name })}
        description={missing ? t('knowledge.sourceMissingHint') : undefined}
      />
      <IncidentFactList facts={resolution} />
      <Section title={t('knowledge.solution')}>
        <ResolutionRecord
          resolution={resolution}
          actions={<MakeRunbookLink resolutionId={resolution.id} />}
          onDeleted={onDeleted}
        />
      </Section>
    </>
  );
}

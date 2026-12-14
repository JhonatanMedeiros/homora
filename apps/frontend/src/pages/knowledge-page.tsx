import { Link, useLocation, useMatch, useNavigate, useParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { PageHeader } from '@/components/page-header';
import { IncidentKnowledgeView } from '@/features/monitoring/knowledge/incident-view';
import { MemoryView } from '@/features/monitoring/knowledge/memory-view';
import { memoryPath, returnPath } from '@/features/monitoring/knowledge/paths';
import { ResolutionView } from '@/features/monitoring/knowledge/resolution-view';
import { t } from '@/i18n';
import { routeId } from '@/pages/route-id';

/** The way back to wherever the screen was opened from. */
function BackLink() {
  const { search } = useLocation();
  return (
    <Button asChild variant="ghost" size="sm" className="self-start">
      <Link to={returnPath(search, memoryPath)}>
        <ArrowLeft data-icon="inline-start" />
        {t('knowledge.back')}
      </Link>
    </Button>
  );
}

function Screen() {
  const navigate = useNavigate();
  const params = useParams();
  const incident = useMatch('/manage/knowledge/incidents/:incidentId');
  const record = useMatch('/manage/knowledge/memory/:id');
  if (incident)
    return (
      <>
        <BackLink />
        <IncidentKnowledgeView incidentId={routeId(params.incidentId) ?? 0} />
      </>
    );
  if (record)
    return (
      <>
        <BackLink />
        <ResolutionView
          id={routeId(params.id) ?? 0}
          onDeleted={() => void navigate(memoryPath, { replace: true })}
        />
      </>
    );
  return (
    <>
      <PageHeader title={t('knowledge.title')} description={t('knowledge.description')} />
      <MemoryView />
    </>
  );
}

export function KnowledgePage() {
  return (
    <section aria-label={t('knowledge.title')} className="flex flex-col gap-6">
      <Screen />
    </section>
  );
}

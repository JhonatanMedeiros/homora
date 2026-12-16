import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Plus } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { PageHeader } from '@/components/page-header';
import { KnowledgeScreen, type KnowledgeViewName } from '@/features/monitoring/knowledge/screen';
import { KnowledgeTabs } from '@/features/monitoring/knowledge/knowledge-tabs';
import {
  libraryPath,
  LISTING_VIEWS,
  memoryPath,
  newRunbookPath,
  returnPath,
} from '@/features/monitoring/knowledge/paths';
import { t } from '@/i18n';

const LISTINGS = new Set<KnowledgeViewName>(LISTING_VIEWS);

/** The way back to wherever the screen was opened from. */
function BackLink({ fallback }: { fallback: string }) {
  const { search } = useLocation();
  return (
    <Button asChild variant="ghost" size="sm" className="self-start">
      <Link to={returnPath(search, fallback)}>
        <ArrowLeft data-icon="inline-start" />
        {t('knowledge.back')}
      </Link>
    </Button>
  );
}

export function KnowledgePage({ view }: { view: KnowledgeViewName }) {
  const navigate = useNavigate();
  const params = useParams();
  const listing = LISTINGS.has(view);
  return (
    <section aria-label={t('knowledge.title')} className="flex flex-col gap-6">
      {listing ? (
        <>
          <PageHeader
            title={t('knowledge.title')}
            description={t('knowledge.description')}
            actions={
              view === 'library' ? (
                <Button asChild size="sm">
                  <Link to={newRunbookPath}>
                    <Plus aria-hidden="true" />
                    {t('knowledge.runbook.new')}
                  </Link>
                </Button>
              ) : undefined
            }
          />
          <KnowledgeTabs />
        </>
      ) : (
        <BackLink
          fallback={
            view === 'incident' || view === 'resolution' || view === 'solution-runbook'
              ? memoryPath
              : libraryPath
          }
        />
      )}
      <KnowledgeScreen view={view} params={params} navigate={navigate} />
    </section>
  );
}

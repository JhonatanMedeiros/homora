import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { KnowledgeLink } from './knowledge-link';
import { resolutionPath } from './paths';

export function MakeRunbookLink({ resolutionId }: { resolutionId: number }) {
  return (
    <Button asChild variant="outline" size="sm">
      <KnowledgeLink to={`${resolutionPath(resolutionId)}/runbook`}>
        {t('knowledge.draft.action')}
      </KnowledgeLink>
    </Button>
  );
}

import { Link } from 'react-router';
import type { Run } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { formatShortDateTime, t } from '@/i18n/index';
import { KnowledgeLink, TEXT_LINK } from '../knowledge-link';
import { authorName } from '../labels';
import { incidentPath, runbookPath } from '../paths';
import { RunState } from './run-item';

export function RunHeader({ run }: { run: Run }) {
  return (
    <div className="flex flex-col gap-2">
      <PageHeader title={run.content.title} />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <RunState run={run} />
        <span className="text-muted-foreground">
          {t('knowledge.run.line', {
            revision: run.revision,
            done: run.progress.filter((step) => step.done).length,
            total: run.content.steps.length,
            author: authorName(run.startedBy),
            time: formatShortDateTime(run.startedAt),
          })}
        </span>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <Link className={TEXT_LINK} to={runbookPath(run.runbookId)}>
          {t('knowledge.run.openRunbook')}
        </Link>
        {run.incident && (
          <KnowledgeLink className={TEXT_LINK} to={incidentPath(run.incident.incidentId)}>
            {t('knowledge.incidentTitle', { name: run.incident.monitorName })}
          </KnowledgeLink>
        )}
      </div>
      {run.currentRevision > run.revision && (
        <p className="text-sm text-muted-foreground">
          {t('knowledge.run.olderRevision', { revision: run.currentRevision })}
        </p>
      )}
    </div>
  );
}

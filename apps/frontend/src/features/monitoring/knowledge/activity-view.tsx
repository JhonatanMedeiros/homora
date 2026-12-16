import { knowledgeInsights, type KnowledgeChange } from '@homora/contracts';
import { formatShortDateTime, t } from '@/i18n';
import { useApiQuery } from '@/lib/server-state';
import { KnowledgeLink, TEXT_LINK } from './knowledge-link';
import { authorName } from './labels';
import { resolutionPath, runbookPath } from './paths';
import { QueryState } from './query-state';
import { RunList } from './runs/index';
import { Section } from './section';

function Change({ change }: { change: KnowledgeChange }) {
  const solution = change.kind === 'solution';
  return (
    <li className="flex flex-col gap-1 py-2 text-sm">
      <KnowledgeLink
        className={`self-start ${TEXT_LINK}`}
        to={solution ? resolutionPath(change.id) : runbookPath(change.id)}
      >
        {solution
          ? t('knowledge.activity.solution', { name: change.title })
          : t('knowledge.activity.revision', {
              title: change.title,
              revision: change.revision ?? 1,
            })}
      </KnowledgeLink>
      <span className="text-xs text-muted-foreground">
        {authorName(change.author)} · {formatShortDateTime(change.at)}
      </span>
    </li>
  );
}

/** Checklists, in progress and finished, and the latest solutions and revisions. */
export function ActivityView() {
  const query = useApiQuery(knowledgeInsights.changes);
  return (
    <>
      <Section title={t('knowledge.run.title')}>
        <RunList filter={{}} />
      </Section>
      <Section title={t('knowledge.activity.changes')}>
        <QueryState query={query} />
        {query.data?.changes.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('knowledge.activity.empty')}</p>
        )}
        <ul className="flex flex-col divide-y">
          {query.data?.changes.map((change) => (
            <Change
              key={`${change.kind} ${String(change.id)} ${String(change.revision)}`}
              change={change}
            />
          ))}
        </ul>
      </Section>
    </>
  );
}

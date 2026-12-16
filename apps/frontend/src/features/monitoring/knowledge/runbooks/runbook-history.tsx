import { runbooks } from '@homora/contracts';
import { formatShortDateTime, t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { ContentChanges } from '../content-changes';
import { KnowledgeLink, TEXT_LINK } from '../knowledge-link';
import { authorName } from '../labels';
import { resolutionPath } from '../paths';
import { QueryState } from '../query-state';
import { Section } from '../section';

/** Every saved text of a runbook and what each one changed. */
export function RunbookHistory({ runbookId }: { runbookId: number }) {
  const query = useApiQuery(runbooks.revisions, { params: { id: runbookId } });
  const revisions = query.data?.revisions ?? [];
  return (
    <Section title={t('knowledge.history.title')}>
      <QueryState query={query} />
      <ul className="flex flex-col divide-y">
        {revisions.map((entry, index) => (
          <li key={entry.revision} className="py-2">
            <details>
              <summary className="cursor-pointer text-sm pointer-coarse:py-3">
                {t('knowledge.history.entry', {
                  revision: entry.revision,
                  author: authorName(entry.author),
                  time: formatShortDateTime(entry.createdAt),
                })}
              </summary>
              <div className="flex flex-col gap-2 pt-2">
                {entry.sourceResolutionId !== null && (
                  <KnowledgeLink
                    className={`self-start text-sm ${TEXT_LINK}`}
                    to={resolutionPath(entry.sourceResolutionId)}
                  >
                    {t('knowledge.history.source')}
                  </KnowledgeLink>
                )}
                <ContentChanges
                  before={revisions[index + 1]?.content ?? null}
                  after={entry.content}
                />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </Section>
  );
}

import { ContentChanges } from '@/features/monitoring/knowledge/content-changes';
import { t } from '@/i18n';
import type { Diff } from './identities/index';

type Content = Parameters<typeof ContentChanges>[0]['after'];
type Proposed = { op?: string; runbookId?: number; content?: Content };
type Current = {
  content?: Content | null;
  boundMonitors?: string[];
  proposedMonitors?: string[];
};

const listed = (names: string[] | undefined) =>
  names && names.length > 0 ? names.join(', ') : t('proposal.empty');

/** A procedure an agent wrote: each changed text beside the one it replaces, never rendered. */
export function RunbookProposalReview({ diff }: { diff: Diff }) {
  const proposed = diff.change?.change as Proposed | undefined;
  const current = (diff.before ?? {}) as Current;
  const revises = proposed?.op === 'revise';
  return (
    <div className="flex flex-col gap-3">
      <p className="break-words">
        {revises
          ? t('proposal.runbook.revise', { title: current.content?.title ?? '' })
          : t('proposal.runbook.create')}
      </p>
      <p className="rounded-md border p-3">{t('proposal.runbook.note')}</p>
      <section className="flex flex-col gap-1">
        <p className="font-semibold">{t('proposal.runbook.monitors')}</p>
        {revises && (
          <p className="break-words">
            {t('proposal.before')}: {listed(current.boundMonitors)}
          </p>
        )}
        <p className="break-words">
          {t('proposal.runbook.proposed')}: {listed(current.proposedMonitors)}
        </p>
      </section>
      {proposed?.content && (
        <ContentChanges before={current.content ?? null} after={proposed.content} />
      )}
    </div>
  );
}

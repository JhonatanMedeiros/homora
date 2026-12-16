import { useState } from 'react';
import { knowledge, runbooks, type Resolution, type Runbook } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { QueryState } from '../query-state';
import { RunbookForm } from '../runbook-editor/index';
import { SolutionChoices, type SolutionChoice } from './solution-choices';
import { solutionDraft } from './solution-draft';

type Done = { onSaved: (saved: Runbook) => void; onCancel: () => void };
type Drafting = Done & { resolution: Resolution; choice: SolutionChoice };

function RevisionDraft({
  resolution,
  choice,
  runbookId,
  ...done
}: Drafting & { runbookId: number }) {
  const query = useApiQuery(runbooks.get, { params: { id: runbookId } });
  const runbook = query.data;
  if (!runbook) return <QueryState query={query} />;
  return (
    <RunbookForm
      runbook={runbook}
      initial={solutionDraft(resolution, choice.parts, runbook)}
      sourceResolutionId={resolution.id}
      {...done}
    />
  );
}

function Draft({ resolution, choice, ...done }: Drafting) {
  if (choice.runbookId !== null)
    return (
      <RevisionDraft
        resolution={resolution}
        choice={choice}
        runbookId={choice.runbookId}
        {...done}
      />
    );
  return (
    <RunbookForm
      runbook={null}
      initial={solutionDraft(resolution, choice.parts, null)}
      sourceResolutionId={resolution.id}
      {...done}
    />
  );
}

/** Turns a recorded solution into a reviewed procedure; nothing is saved until the last step. */
export function SolutionRunbook({ resolutionId, ...done }: Done & { resolutionId: number }) {
  const query = useApiQuery(knowledge.resolution, { params: { id: resolutionId } });
  const [choice, setChoice] = useState<SolutionChoice | null>(null);
  const resolution = query.data;
  if (!resolution) return <QueryState query={query} />;
  return (
    <>
      <PageHeader title={t('knowledge.draft.title')} description={t('knowledge.draft.hint')} />
      {choice ? (
        <Draft resolution={resolution} choice={choice} {...done} />
      ) : (
        <SolutionChoices resolution={resolution} onContinue={setChoice} onCancel={done.onCancel} />
      )}
    </>
  );
}

import { knowledgeRuns, type Run } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { DeleteRun } from './delete-run';
import { QueryState } from '../query-state';
import { RunBody } from './run-body';
import { RunHeader } from './run-header';
import { RunOutcome } from './run-outcome';

/** A checklist being followed; it is saved as it goes and can be left and resumed. */
export function RunView({ id, onDeleted }: { id: number; onDeleted: (run: Run) => void }) {
  const query = useApiQuery(knowledgeRuns.get, { params: { id } });
  const run = query.data;
  if (!run) return <QueryState query={query} />;
  return (
    <>
      <RunHeader run={run} />
      <RunBody run={run} />
      <RunOutcome run={run} />
      {run.endedAt !== null && <DeleteRun run={run} onDeleted={() => onDeleted(run)} />}
    </>
  );
}

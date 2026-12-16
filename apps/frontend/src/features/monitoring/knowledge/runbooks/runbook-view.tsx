import { runbooks } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import { QueryState } from '../query-state';
import { RunbookActions } from './runbook-actions';
import { RunbookText } from './runbook-content';
import { RunbookHeader } from './runbook-header';
import { RunbookHistory } from './runbook-history';
import { RunbookUsage } from './runbook-usage';

export function RunbookView({ id, onDeleted }: { id: number; onDeleted: () => void }) {
  const query = useApiQuery(runbooks.get, { params: { id } });
  const runbook = query.data;
  if (!runbook) return <QueryState query={query} />;
  return (
    <>
      <RunbookHeader runbook={runbook} />
      <RunbookActions runbook={runbook} onDeleted={onDeleted} />
      <RunbookText content={runbook.content} references={runbook.references} />
      <RunbookUsage runbook={runbook} />
      <RunbookHistory runbookId={id} />
    </>
  );
}

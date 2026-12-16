import { runbooks, type Runbook } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { QueryState } from '../query-state';
import { draftOf, EMPTY_DRAFT } from '../runbook-draft';
import { RunbookForm } from './runbook-form';

type Done = { onSaved: (saved: Runbook) => void; onCancel: () => void };

export function NewRunbook(done: Done) {
  return (
    <>
      <PageHeader title={t('knowledge.runbook.new')} />
      <RunbookForm runbook={null} initial={EMPTY_DRAFT} {...done} />
    </>
  );
}

export function EditRunbook({ id, ...done }: Done & { id: number }) {
  const query = useApiQuery(runbooks.get, { params: { id } });
  const runbook = query.data;
  if (!runbook) return <QueryState query={query} />;
  return (
    <>
      <PageHeader title={t('knowledge.runbook.edit', { title: runbook.title })} />
      <RunbookForm runbook={runbook} initial={draftOf(runbook)} {...done} />
    </>
  );
}

import { knowledgeInsights, runbooks, type Runbook, type RunbookFields } from '@homora/contracts';
import { api, explained } from '@/lib/api-client';
import { useApiMutation } from '@/lib/server-state';
import { t } from '@/i18n/index';

const AFFECTED = [
  runbooks.list,
  runbooks.get,
  runbooks.revisions,
  runbooks.suggestions,
  knowledgeInsights.changes,
];

export const useSaveRunbook = (onSuccess: (saved: Runbook) => void) =>
  useApiMutation(
    ({ runbook, fields }: { runbook: Runbook | null; fields: RunbookFields }) =>
      explained(
        runbook
          ? api.request(runbooks.update, {
              params: { id: runbook.id },
              body: { ...fields, version: runbook.version },
            })
          : api.request(runbooks.create, { body: fields }),
        t('knowledge.saveError'),
      ),
    { invalidates: AFFECTED, onSuccess },
  );

export const useArchiveRunbook = () =>
  useApiMutation(
    (runbook: Runbook) =>
      explained(
        api.request(runbooks.archive, {
          params: { id: runbook.id },
          body: { archived: runbook.archivedAt === null, version: runbook.version },
        }),
        t('knowledge.saveError'),
      ),
    { invalidates: AFFECTED },
  );

export const useDeleteRunbook = (onSuccess: () => void) =>
  useApiMutation(
    (id: number) =>
      explained(api.request(runbooks.remove, { params: { id } }), t('knowledge.deleteError')),
    { invalidates: AFFECTED, onSuccess },
  );

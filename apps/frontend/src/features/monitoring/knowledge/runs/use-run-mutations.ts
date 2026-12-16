import { knowledgeInsights, knowledgeRuns, runbooks, type Run } from '@homora/contracts';
import type { RunResult } from '@homora/shared';
import { api, explained } from '@/lib/api-client';
import { invalidate, useApiMutation } from '@/lib/server-state';
import { t } from '@/i18n/index';

const AFFECTED = [knowledgeRuns.list, knowledgeRuns.get, runbooks.get, knowledgeInsights.summary];

/** Writes to a run. A refused write reads the run again, to show what changed elsewhere. */
const useRunWrite = <Input, Output>(
  write: (input: Input) => Promise<Output>,
  onSuccess?: (output: Output) => void,
) =>
  useApiMutation((input: Input) => explained(write(input), t('knowledge.saveError')), {
    invalidates: AFFECTED,
    onSuccess,
    onError: () => void invalidate(knowledgeRuns.get),
  });

export const useStartRun = (onStarted: (run: Run) => void) =>
  useRunWrite(
    (body: { runbookId: number; incidentId?: number; startKey: string }) =>
      api.request(knowledgeRuns.start, { body }),
    onStarted,
  );

export const useSetStep = () =>
  useRunWrite(
    ({ run, stepId, done, note }: { run: Run; stepId: string; done: boolean; note: string }) =>
      api.request(knowledgeRuns.setStep, {
        params: { id: run.id, stepId },
        body: { done, note, version: run.version },
      }),
  );

export const useSetNotes = () =>
  useRunWrite(({ run, notes }: { run: Run; notes: string }) =>
    api.request(knowledgeRuns.setNotes, {
      params: { id: run.id },
      body: { notes, version: run.version },
    }),
  );

export const useFinishRun = () =>
  useRunWrite(({ run, result }: { run: Run; result: RunResult }) =>
    api.request(knowledgeRuns.finish, {
      params: { id: run.id },
      body: { result, version: run.version },
    }),
  );

export const useDeleteRun = (onDeleted: () => void) =>
  useApiMutation(
    (id: number) =>
      explained(api.request(knowledgeRuns.remove, { params: { id } }), t('knowledge.deleteError')),
    { invalidates: [knowledgeRuns.list, runbooks.get], onSuccess: onDeleted },
  );

import { useState } from 'react';
import type { Run } from '@homora/contracts';
import { KNOWLEDGE_LIMITS, RUN_RESULTS, type RunResult } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormError } from '@/components/form-error';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import { Section } from '../section';
import { TextAreaField } from '../runbook-editor/index';
import { useFinishRun, useSetNotes } from './use-run-mutations';

function Notes({ run }: { run: Run }) {
  const [draft, setDraft] = useState<string | null>(null);
  const save = useSetNotes();
  if (run.endedAt !== null)
    return run.notes ? (
      <p className="text-sm break-words whitespace-pre-wrap">{run.notes}</p>
    ) : null;
  return (
    <>
      <TextAreaField
        id="run-notes"
        label={t('knowledge.run.notes')}
        value={draft ?? run.notes}
        max={KNOWLEDGE_LIMITS.note}
        onChange={setDraft}
      />
      {draft !== null && draft !== run.notes && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          disabled={save.isPending}
          onClick={() => save.mutate({ run, notes: draft }, { onSuccess: () => setDraft(null) })}
        >
          {t('knowledge.run.saveNotes')}
        </Button>
      )}
      <FormError>{save.error?.message}</FormError>
    </>
  );
}

function Finish({ run }: { run: Run }) {
  const [result, setResult] = useState<RunResult>('helped');
  const finish = useFinishRun();
  return (
    <>
      <p className="text-sm text-muted-foreground">{t('knowledge.run.finishHint')}</p>
      <div className="flex flex-wrap items-end gap-2">
        <Field className="min-w-48 flex-1">
          <FieldLabel htmlFor="run-result">{t('knowledge.run.outcome')}</FieldLabel>
          <FormSelect
            id="run-result"
            value={result}
            onChange={(event) =>
              setResult(RUN_RESULTS.find((item) => item === event.target.value) ?? 'helped')
            }
          >
            {RUN_RESULTS.map((item) => (
              <FormSelectOption key={item} value={item}>
                {t(`knowledge.run.result.${item}`)}
              </FormSelectOption>
            ))}
          </FormSelect>
        </Field>
        <Button
          type="button"
          disabled={finish.isPending}
          onClick={() => finish.mutate({ run, result })}
        >
          {t('knowledge.run.finish')}
        </Button>
      </div>
      <FormError>{finish.error?.message}</FormError>
    </>
  );
}

/** Notes and, while the run is open, how it went. */
export function RunOutcome({ run }: { run: Run }) {
  return (
    <Section title={t('knowledge.run.outcome')}>
      <Notes run={run} />
      {run.endedAt === null && <Finish run={run} />}
    </Section>
  );
}

import { useState } from 'react';
import type { Run } from '@homora/contracts';
import { KNOWLEDGE_LIMITS, type RunbookStep } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n/index';
import { SafeMarkdown } from '../markdown';
import { TextAreaField } from '../runbook-editor/index';
import { useSetStep } from './use-run-mutations';
import { CheckboxLabel } from '@/components/checkbox-label';

/** One step of a run: ticked as it is done, with a private note. */
export function RunStepItem({ run, step }: { run: Run; step: RunbookStep }) {
  const saved = run.progress.find((item) => item.stepId === step.id);
  const done = saved?.done ?? false;
  const [draft, setDraft] = useState<string | null>(null);
  const note = draft ?? saved?.note ?? '';
  const save = useSetStep();
  const active = run.endedAt === null;
  return (
    <li className="flex flex-col gap-2 py-3">
      <CheckboxLabel
        id={`run-step-${step.id}`}
        checked={done}
        disabled={!active}
        onChange={(checked) => {
          // Not disabled while saving: a disabled control drops keyboard focus.
          if (!save.isPending) save.mutate({ run, stepId: step.id, done: checked, note });
        }}
      >
        {step.title}
      </CheckboxLabel>
      {step.detail && <SafeMarkdown text={step.detail} references={run.references} />}
      {active ? (
        <>
          <TextAreaField
            id={`run-note-${step.id}`}
            label={t('knowledge.run.stepNote', { step: step.title })}
            value={note}
            max={KNOWLEDGE_LIMITS.note}
            rows={1}
            onChange={setDraft}
          />
          {draft !== null && draft !== (saved?.note ?? '') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              disabled={save.isPending}
              onClick={() =>
                save.mutate(
                  { run, stepId: step.id, done, note: draft },
                  { onSuccess: () => setDraft(null) },
                )
              }
            >
              {t('knowledge.run.saveNote')}
            </Button>
          )}
        </>
      ) : (
        note && <p className="text-sm break-words whitespace-pre-wrap">{note}</p>
      )}
      <FormError>{save.error?.message}</FormError>
    </li>
  );
}

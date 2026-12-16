import { useState } from 'react';
import { runbooks, type Resolution } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { FormSelect, FormSelectOption } from '@/components/form-select';
import { t } from '@/i18n/index';
import { useApiQuery } from '@/lib/server-state';
import { SOLUTION_PARTS, type SolutionPart } from './solution-draft';
import { CheckboxLabel } from '@/components/checkbox-label';

export type SolutionChoice = { parts: SolutionPart[]; runbookId: number | null };

const LABELS = {
  diagnosis: 'knowledge.diagnosisShort',
  solution: 'knowledge.solution',
  prevention: 'knowledge.preventionShort',
} as const;

/** What to copy from the solution, and into which runbook. */
export function SolutionChoices({
  resolution,
  onContinue,
  onCancel,
}: {
  resolution: Resolution;
  onContinue: (choice: SolutionChoice) => void;
  onCancel: () => void;
}) {
  const [parts, setParts] = useState<SolutionPart[]>(['solution']);
  const [runbookId, setRunbookId] = useState<number | null>(null);
  const { data } = useApiQuery(runbooks.list, { query: {} });
  return (
    <form
      aria-label={t('knowledge.draft.title')}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onContinue({ parts, runbookId });
      }}
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">{t('knowledge.draft.copy')}</legend>
        {SOLUTION_PARTS.filter((part) => resolution[part]).map((part) => (
          <div key={part} className="flex min-w-0 flex-col items-start">
            <CheckboxLabel
              id={`copy-${part}`}
              checked={parts.includes(part)}
              onChange={(checked) =>
                setParts((now) => (checked ? [...now, part] : now.filter((item) => item !== part)))
              }
            >
              {t(LABELS[part])}
            </CheckboxLabel>
            <p className="line-clamp-3 pl-6 text-sm break-words text-muted-foreground">
              {resolution[part]}
            </p>
          </div>
        ))}
      </fieldset>
      <Field>
        <FieldLabel htmlFor="draft-target">{t('knowledge.draft.target')}</FieldLabel>
        <FormSelect
          id="draft-target"
          value={String(runbookId ?? '')}
          onChange={(event) => setRunbookId(Number(event.target.value) || null)}
        >
          <FormSelectOption value="">{t('knowledge.runbook.new')}</FormSelectOption>
          {data?.runbooks.map((runbook) => (
            <FormSelectOption key={runbook.id} value={String(runbook.id)}>
              {runbook.title}
            </FormSelectOption>
          ))}
        </FormSelect>
      </Field>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t('knowledge.cancel')}
        </Button>
        <Button type="submit" disabled={parts.length === 0}>
          {t('knowledge.draft.continue')}
        </Button>
      </div>
    </form>
  );
}

import { KNOWLEDGE_LIMITS } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n/index';
import { randomKey } from '../random-key';
import { StepEditor, type DraftStep } from './step-editor';

export function StepsField({
  steps,
  onChange,
}: {
  steps: DraftStep[];
  onChange: (steps: DraftStep[]) => void;
}) {
  const move = (index: number, offset: -1 | 1) => {
    const next = [...steps];
    const [step] = next.splice(index, 1);
    next.splice(index + offset, 0, step!);
    onChange(next);
  };
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-semibold">{t('knowledge.runbook.steps')}</legend>
      <ol className="flex flex-col gap-3">
        {steps.map((step, index) => (
          <StepEditor
            key={step.key}
            step={step}
            number={index + 1}
            last={index === steps.length - 1}
            onChange={(part) =>
              onChange(steps.map((item) => (item === step ? { ...item, ...part } : item)))
            }
            onMove={(offset) => move(index, offset)}
            onRemove={() => onChange(steps.filter((item) => item !== step))}
          />
        ))}
      </ol>
      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={steps.length >= KNOWLEDGE_LIMITS.steps}
        onClick={() => onChange([...steps, { key: randomKey(), title: '', detail: '' }])}
      >
        {t('knowledge.editor.addStep')}
      </Button>
    </fieldset>
  );
}

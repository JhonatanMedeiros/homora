import { Check, Minus } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import type { GuideStep, GuideStepId } from './use-guide';

function Mark({ step, number }: { step: GuideStep; number: number }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-6 shrink-0 place-items-center rounded-full border text-xs',
        step.done && 'border-success text-success',
        !step.done && step.skipped && 'border-dashed',
      )}
    >
      {step.done ? <Check className="size-3.5" /> : step.skipped ? <Minus /> : number}
    </span>
  );
}

/** Every step, in a column, or as numbers in a row on a phone. */
export function GuideNav({
  steps,
  current,
  onOpen,
}: {
  steps: readonly GuideStep[];
  current: GuideStepId;
  onOpen: (id: GuideStepId) => void;
}) {
  return (
    <nav aria-label={t('netguide.steps')} className="border-b p-2 md:border-r md:border-b-0">
      <ol className="m-0 flex list-none justify-between gap-1 p-0 md:flex-col">
        {steps.map((step, index) => {
          const active = step.id === current;
          return (
            <li key={step.id} className="min-w-0">
              <Button
                type="button"
                variant="ghost"
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'h-11 w-11 justify-center gap-3 px-0 font-normal md:w-full md:justify-start md:px-3',
                  active && 'bg-accent font-medium text-accent-foreground',
                )}
                onClick={() => onOpen(step.id)}
              >
                <Mark step={step} number={index + 1} />
                <span className="max-md:sr-only">{t(`netguide.${step.id}.name`)}</span>
                {step.done || step.skipped ? (
                  <span className="sr-only">
                    {`(${t(step.done ? 'netguide.done' : 'netguide.skipped')})`}
                  </span>
                ) : null}
              </Button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

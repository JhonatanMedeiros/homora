/** One step: what it is for, the one thing to do, and what will be on screen afterwards. */
import type { RefObject } from 'react';
import { CircleCheck } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { Preview } from './preview';
import { StepAction } from './step-action';
import { useGuideSources, type GuideStep } from './use-guide';

export function GuideStepView({
  step,
  heading,
  skipping,
  onSkip,
  onNext,
}: {
  step: GuideStep;
  heading: RefObject<HTMLHeadingElement | null>;
  skipping: boolean;
  onSkip: () => void;
  onNext: () => void;
}) {
  const from = useGuideSources();
  // Without a source to read, the devices are the ones a person registers.
  const byHand = step.id === 'devices' && from.known && from.sources.length === 0;
  const text = byHand ? 'byHand' : step.id;

  return (
    <div className="flex min-w-0 flex-col gap-4 p-4 md:p-5">
      <div className="flex flex-col gap-1">
        <h3 ref={heading} tabIndex={-1} className="m-0 text-lg font-semibold outline-none">
          {t(`netguide.${text}.title`)}
        </h3>
        <p className="m-0 max-w-prose text-sm text-muted-foreground">{t(`netguide.${text}.why`)}</p>
      </div>
      <StepAction step={step} from={from} skipping={skipping} onSkip={onSkip} />
      <div className="flex flex-wrap items-center gap-3">
        {step.done ? (
          <span className="flex items-center gap-1.5 text-sm">
            <CircleCheck aria-hidden="true" className="size-4 text-success" />
            {t('netguide.done')}
          </span>
        ) : null}
        {step.done || step.skipped ? (
          <Button
            type="button"
            variant={step.done ? 'default' : 'outline'}
            className="pointer-coarse:h-11"
            onClick={onNext}
          >
            {t('netguide.next')}
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            className="-ml-3 pointer-coarse:h-11"
            disabled={skipping}
            onClick={onSkip}
          >
            {t('netguide.skip')}
          </Button>
        )}
      </div>
      {step.done ? null : <Preview step={step.id} />}
    </div>
  );
}

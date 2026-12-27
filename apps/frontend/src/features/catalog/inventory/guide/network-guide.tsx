/** Teaches the Network page while it is set up: one step at a time, then what each view answers. */
import { useEffect, useRef, useState } from 'react';
import { Button } from '@homora/ui/button';
import { Card } from '@homora/ui/card';
import { Progress } from '@homora/ui/progress';
import type { NetworkGuide as Guide } from '@homora/contracts';
import { t } from '@/i18n';
import { GuideFinish } from './guide-finish';
import { GuideNav } from './guide-nav';
import { GuideStepView } from './guide-step-view';
import { isPending, useGuideChange, type GuideStep, type GuideStepId } from './use-guide';

type Picked = { id: GuideStepId; wasDone: boolean };

/** The step a person opened, until they do it; otherwise the first one left. */
function currentStep(steps: readonly GuideStep[], picked: Picked | null) {
  const step = picked && steps.find((item) => item.id === picked.id);
  if (step && (picked.wasDone || !step.done)) return step;
  return steps.find((item) => isPending(item));
}

export function NetworkGuide({ guide }: { guide: Guide }) {
  const { steps } = guide;
  const [picked, setPicked] = useState<Picked | null>(null);
  const change = useGuideChange();
  const heading = useRef<HTMLHeadingElement>(null);
  const step = currentStep(steps, picked);
  const finished = steps.filter((item) => !isPending(item)).length;
  const progress = t('netguide.progress', { done: finished, total: steps.length });

  // The button that finished a step leaves with it: its focus goes to what replaced it.
  const shown = useRef(step?.id);
  useEffect(() => {
    if (shown.current === step?.id) return;
    shown.current = step?.id;
    if (document.activeElement === document.body) heading.current?.focus();
  }, [step?.id]);

  const open = (id: GuideStepId) =>
    setPicked({ id, wasDone: steps.find((item) => item.id === id)?.done === true });
  const next = () => {
    const after = step ? steps.slice(steps.indexOf(step) + 1) : [];
    // Reviewing goes in order; past the last one it is whatever is left, or the end.
    if (after[0]) open(after[0].id);
    else setPicked(null);
  };
  const skip = (id: GuideStepId) => {
    const skipped = steps.filter((item) => item.skipped || item.id === id).map((item) => item.id);
    change.mutate({ skipped }, { onSuccess: () => setPicked(null) });
  };

  return (
    <Card
      role="region"
      aria-labelledby="network-guide-title"
      className="gap-0 overflow-hidden py-0"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-2">
        <h2 id="network-guide-title" className="m-0 text-base font-semibold">
          {t('netguide.title')}
        </h2>
        <Progress
          value={(finished / steps.length) * 100}
          aria-label={progress}
          className="hidden max-w-44 sm:block"
        />
        <span className="text-sm text-muted-foreground tabular-nums">{progress}</span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="ml-auto pointer-coarse:h-11"
          aria-label={t('netguide.hideLabel')}
          disabled={change.isPending}
          onClick={() => change.mutate({ dismissed: true })}
        >
          {t('netguide.hide')}
        </Button>
      </div>
      {step ? (
        <div className="grid md:grid-cols-[15rem_minmax(0,1fr)]">
          <GuideNav steps={steps} current={step.id} onOpen={open} />
          <GuideStepView
            key={step.id}
            step={step}
            heading={heading}
            skipping={change.isPending}
            onSkip={() => skip(step.id)}
            onNext={next}
          />
        </div>
      ) : (
        <GuideFinish
          heading={heading}
          onReview={() => open(steps[0]!.id)}
          onClose={() => change.mutate({ dismissed: true })}
          closing={change.isPending}
        />
      )}
    </Card>
  );
}

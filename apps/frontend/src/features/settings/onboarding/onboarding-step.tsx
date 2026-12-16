import { Circle, CircleCheck, CircleMinus } from 'lucide-react';
import type { OnboardingState } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { ONBOARDING_PATHS } from './use-onboarding';

type Step = OnboardingState['steps'][number];

function StepIcon({ step }: { step: Step }) {
  if (step.done) return <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" />;
  const Icon = step.skipped ? CircleMinus : Circle;
  return <Icon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />;
}

function StepActions({
  step,
  navigate,
  onSkip,
}: {
  step: Step;
  navigate: (path: string) => void;
  onSkip: (skipped: boolean) => void;
}) {
  if (step.done) return null;
  if (step.skipped)
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => onSkip(false)}>
        {t('onboarding.undoSkip')}
      </Button>
    );
  return (
    <div className="flex items-center gap-2">
      {step.level === 'optional' && (
        <Button type="button" variant="ghost" size="sm" onClick={() => onSkip(true)}>
          {t('onboarding.skip')}
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => navigate(ONBOARDING_PATHS[step.id])}
      >
        {t('onboarding.open')}
        <span className="sr-only">: {t(`onboarding.step.${step.id}`)}</span>
      </Button>
    </div>
  );
}

/** One checklist step: its state, what it is for, and the way to do it. */
export function OnboardingStep({
  step,
  navigate,
  onSkip,
}: {
  step: Step;
  navigate: (path: string) => void;
  onSkip: (skipped: boolean) => void;
}) {
  const pending = !step.done && !step.skipped;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
      <StepIcon step={step} />
      <div className="min-w-0 flex-1 basis-48">
        <p
          className={pending ? 'text-sm font-medium' : 'text-sm text-muted-foreground line-through'}
        >
          {t(`onboarding.step.${step.id}`)}
          {!pending && (
            <span className="sr-only">
              {' '}
              ({step.done ? t('onboarding.done') : t('onboarding.skipped')})
            </span>
          )}
        </p>
        {pending && (
          <p className="text-sm text-muted-foreground">{t(`onboarding.step.${step.id}Hint`)}</p>
        )}
      </div>
      <StepActions step={step} navigate={navigate} onSkip={onSkip} />
    </li>
  );
}

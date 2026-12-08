import { X } from 'lucide-react';
import { toast } from 'sonner';
import type { OnboardingLevel } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { Progress } from '@homora/ui/progress';
import { t } from '@/i18n';
import { OnboardingStep } from './onboarding-step';
import { shouldShowOnboarding, useOnboarding } from './use-onboarding';

const LEVELS: OnboardingLevel[] = ['essential', 'recommended', 'optional'];

const run = (action: Promise<void>) =>
  void action.catch((error: unknown) =>
    toast.error(error instanceof Error ? error.message : t('onboarding.saveError')),
  );

function OnboardingHeader({
  finished,
  total,
  onHide,
}: {
  finished: number;
  total: number;
  onHide: () => void;
}) {
  const progress = t('onboarding.progress', { done: finished, total });
  return (
    <CardHeader>
      <CardTitle id="onboarding-title" className="text-base">
        {t('onboarding.title')}
      </CardTitle>
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Progress value={(finished / total) * 100} aria-label={progress} className="max-w-40" />
        <span>{progress}</span>
      </div>
      <CardAction>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t('onboarding.hideLabel')}
          onClick={onHide}
        >
          <X aria-hidden="true" />
          {t('onboarding.hide')}
        </Button>
      </CardAction>
    </CardHeader>
  );
}

/** The Getting started checklist on the Home. Each step links to where it is done. */
export function OnboardingCard({
  navigate,
  alreadyRead = false,
}: {
  navigate: (path: string) => void;
  /** The screen around the card has just read the state. */
  alreadyRead?: boolean;
}) {
  const { state, setDismissed, setSkipped } = useOnboarding({ reuse: alreadyRead });
  if (!shouldShowOnboarding(state)) return null;
  const finished = state.steps.filter((step) => step.done || step.skipped).length;

  return (
    <Card aria-labelledby="onboarding-title" role="region" className="gap-4">
      <OnboardingHeader
        finished={finished}
        total={state.steps.length}
        onHide={() => run(setDismissed(true))}
      />
      <CardContent className="flex flex-col gap-4">
        {LEVELS.map((level) => (
          <section key={level} aria-labelledby={`onboarding-${level}`}>
            <h3
              id={`onboarding-${level}`}
              className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase"
            >
              {t(`onboarding.level.${level}`)}
            </h3>
            <ul className="flex flex-col divide-y divide-border">
              {state.steps
                .filter((step) => step.level === level)
                .map((step) => (
                  <OnboardingStep
                    key={step.id}
                    step={step}
                    navigate={navigate}
                    onSkip={(skipped) => run(setSkipped(step.id, skipped))}
                  />
                ))}
            </ul>
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

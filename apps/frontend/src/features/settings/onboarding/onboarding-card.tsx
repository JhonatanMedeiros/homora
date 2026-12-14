import { useState } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { ChevronDown, X } from 'lucide-react';
import { toast } from 'sonner';
import type { OnboardingLevel } from '@homora/shared';
import { Button } from '@homora/ui/button';
import { Card, CardContent } from '@homora/ui/card';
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
    <div className="flex items-center gap-2 px-3">
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          className="group h-auto min-w-0 flex-1 flex-wrap justify-start gap-x-3 gap-y-0 py-2"
        >
          <ChevronDown className="group-data-[state=closed]:-rotate-90" />
          <span id="onboarding-title">{t('onboarding.title')}</span>
          <Progress
            value={(finished / total) * 100}
            aria-label={progress}
            className="hidden max-w-32 sm:block"
          />
          <span className="text-xs text-muted-foreground">{progress}</span>
        </Button>
      </CollapsibleTrigger>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={t('onboarding.hideLabel')}
        onClick={onHide}
      >
        <X aria-hidden="true" />
        <span className="max-sm:sr-only">{t('onboarding.hide')}</span>
      </Button>
    </div>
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
  const [expanded, setExpanded] = useState<boolean>();
  if (!shouldShowOnboarding(state)) return null;
  const finished = state.steps.filter((step) => step.done || step.skipped).length;

  return (
    <Collapsible
      onOpenChange={setExpanded}
      open={expanded ?? state.steps.some((step) => step.level === 'essential' && !step.done)}
      asChild
    >
      <Card aria-labelledby="onboarding-title" role="region" className="gap-0 py-1">
        <OnboardingHeader
          finished={finished}
          total={state.steps.length}
          onHide={() => run(setDismissed(true))}
        />
        <CollapsibleContent>
          <CardContent className="flex flex-col gap-4 py-4">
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
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

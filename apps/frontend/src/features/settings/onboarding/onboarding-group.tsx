import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { OnboardingLevel, OnboardingState } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@homora/ui/collapsible';
import { t } from '@/i18n';
import { OnboardingStep } from './onboarding-step';

/** One collapsible setup-guide task group with completion counter badge. */
export function OnboardingGroup({
  level,
  steps,
  navigate,
  onSkip,
}: {
  level: OnboardingLevel;
  steps: OnboardingState['steps'];
  navigate: (path: string) => void;
  onSkip: (stepId: OnboardingState['steps'][number]['id'], skipped: boolean) => void;
}) {
  const doneCount = steps.filter((step) => step.done || step.skipped).length;
  const allDone = doneCount === steps.length;
  const [open, setOpen] = useState<boolean>();

  return (
    <Collapsible open={open ?? !allDone} onOpenChange={setOpen} asChild>
      <section
        aria-labelledby={`onboarding-${level}`}
        className="rounded-lg border bg-muted/20 px-3 py-1.5"
      >
        <CollapsibleTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="group h-auto w-full justify-between px-1 py-1.5 text-left"
          >
            <span className="flex items-center gap-2">
              <ChevronDown
                aria-hidden="true"
                className="size-3.5 text-muted-foreground transition-transform group-data-[state=closed]:-rotate-90"
              />
              <span
                id={`onboarding-${level}`}
                className="text-xs font-medium tracking-wide text-muted-foreground uppercase"
              >
                {t(`onboarding.level.${level}`)}
              </span>
            </span>
            <Badge
              variant={allDone ? 'success' : 'secondary'}
              className="font-mono text-[11px] tabular-nums"
            >
              {t('onboarding.groupProgress', { done: doneCount, total: steps.length })}
            </Badge>
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
            {steps.map((step) => (
              <OnboardingStep
                key={step.id}
                step={step}
                navigate={navigate}
                onSkip={(skipped) => onSkip(step.id, skipped)}
              />
            ))}
          </ul>
        </CollapsibleContent>
      </section>
    </Collapsible>
  );
}

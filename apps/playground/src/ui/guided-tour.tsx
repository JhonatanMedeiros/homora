import { useEffect } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { pt } from '../i18n';
import type { ScenarioId } from '../types';

export type TourStepId = 'organize' | 'incident' | 'map' | 'proposals';

const STEPS: readonly TourStepId[] = ['organize', 'incident', 'map', 'proposals'];

export function GuidedTour({
  open,
  stepIndex,
  onStepChange,
  onClose,
  onNavigate,
  onOpenSimulate,
  onSwitchScenario,
  activeScenario,
  hasServices,
  hasPendingProposals,
}: {
  open: boolean;
  stepIndex: number;
  onStepChange: (index: number) => void;
  onClose: () => void;
  onNavigate: (path: string, arrange?: 'group' | 'map') => void;
  onOpenSimulate: () => void;
  onSwitchScenario: (id: ScenarioId) => Promise<void>;
  activeScenario: ScenarioId;
  hasServices: boolean;
  hasPendingProposals: boolean;
}) {
  const step = STEPS[Math.max(0, Math.min(STEPS.length - 1, stepIndex))]!;
  const isFirst = stepIndex <= 0;
  const isLast = stepIndex >= STEPS.length - 1;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const targetMissing =
    (step === 'organize' && !hasServices) ||
    (step === 'incident' && !hasServices) ||
    (step === 'proposals' && activeScenario === 'advanced-homelab' && !hasPendingProposals);

  const runStepAction = async () => {
    if (step === 'organize') {
      onNavigate('/services', 'group');
      return;
    }
    if (step === 'incident') {
      onOpenSimulate();
      return;
    }
    if (step === 'map') {
      if (activeScenario !== 'advanced-homelab') await onSwitchScenario('advanced-homelab');
      onNavigate('/services', 'map');
      return;
    }
    if (activeScenario !== 'advanced-homelab') await onSwitchScenario('advanced-homelab');
    onNavigate('/manage/agents');
  };

  return (
    <aside
      aria-label={pt('pg.tour')}
      aria-live="polite"
      className="fixed right-3 bottom-20 left-3 z-40 mx-auto max-w-md rounded-xl border bg-popover p-4 text-popover-foreground shadow-lg md:right-6 md:bottom-6 md:left-auto"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-xs text-accent-text">
            {pt('pg.tourProgress', { current: stepIndex + 1, total: STEPS.length })}
          </span>
          <h2 className="text-sm font-semibold text-foreground">
            {pt(`pg.tourStep.${step}.title`)}
          </h2>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={pt('pg.tourSkip')}
          className="shrink-0 pointer-coarse:size-11"
          onClick={onClose}
        >
          <X aria-hidden="true" />
        </Button>
      </div>

      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {pt(`pg.tourStep.${step}.body`)}
      </p>

      {targetMissing && (
        <p className="mt-2 rounded-md border bg-muted/50 px-2.5 py-2 text-xs text-muted-foreground">
          {pt('pg.tourTargetMissing')}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="pointer-coarse:min-h-11"
          onClick={() => void runStepAction()}
        >
          <ArrowRight aria-hidden="true" />
          {pt('pg.tourGoThere')}
        </Button>
        <div className="flex items-center gap-1.5">
          {!isFirst && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="pointer-coarse:min-h-11"
              onClick={() => onStepChange(stepIndex - 1)}
            >
              <ChevronLeft aria-hidden="true" />
              {pt('pg.tourBack')}
            </Button>
          )}
          {isLast ? (
            <Button type="button" size="sm" className="pointer-coarse:min-h-11" onClick={onClose}>
              {pt('pg.tourFinish')}
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              className="pointer-coarse:min-h-11"
              onClick={() => onStepChange(stepIndex + 1)}
            >
              {pt('pg.tourNext')}
              <ChevronRight aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </aside>
  );
}

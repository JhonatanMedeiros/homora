import type { RefObject } from 'react';
import { Check } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@homora/ui/dialog';
import { cn } from '@homora/ui/lib/utils';
import { SCENARIO_CATALOG } from '../fixtures/registry';
import { pt, type PlaygroundMessageKey } from '../i18n';
import type { ScenarioId } from '../types';

export function ScenarioDialog({
  open,
  onOpenChange,
  activeScenario,
  onSelect,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeScenario: ScenarioId;
  onSelect: (id: ScenarioId) => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[85svh] max-w-2xl overflow-y-auto"
        onCloseAutoFocus={(event) => {
          if (returnFocusRef?.current) {
            event.preventDefault();
            returnFocusRef.current.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{pt('pg.scenarioSwitch')}</DialogTitle>
          <DialogDescription>{pt('pg.scenarioDescription')}</DialogDescription>
        </DialogHeader>
        <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2">
          {SCENARIO_CATALOG.map((item) => {
            const active = item.id === activeScenario;
            const nameKey = `pg.scenario.${item.id}.name` as PlaygroundMessageKey;
            const summaryKey = `pg.scenario.${item.id}.summary` as PlaygroundMessageKey;
            const taskKey = `pg.scenario.${item.id}.task` as PlaygroundMessageKey;
            return (
              <li key={item.id} className="flex">
                <button
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => {
                    onSelect(item.id);
                    onOpenChange(false);
                  }}
                  className={cn(
                    'flex min-h-11 w-full flex-col gap-1.5 rounded-lg border p-3.5 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none',
                    active && 'border-primary bg-primary/10',
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">{pt(nameKey)}</span>
                    {active && (
                      <Badge variant="secondary" className="gap-1">
                        <Check aria-hidden="true" className="size-3" />
                        {pt('pg.scenarioActive')}
                      </Badge>
                    )}
                  </span>
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    {pt(summaryKey)}
                  </span>
                  <span className="mt-auto pt-1 text-xs text-foreground">
                    <strong className="font-medium text-accent-text">
                      {pt('pg.scenarioWhatToTry')}
                    </strong>{' '}
                    {pt(taskKey)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

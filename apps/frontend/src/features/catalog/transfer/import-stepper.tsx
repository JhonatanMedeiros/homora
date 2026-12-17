import { Check } from 'lucide-react';
import { cn } from '@homora/ui/lib/utils';
import { t, type MessageKey } from '@/i18n';

const STEPS: { id: 1 | 2 | 3; label: MessageKey }[] = [
  { id: 1, label: 'transfer.stepper.select' },
  { id: 2, label: 'transfer.stepper.review' },
  { id: 3, label: 'transfer.stepper.apply' },
];

/**
 * Three-step progress indicator for the backup/configuration import flow. Only `complete`, a
 * confirmed write, marks the last step as done.
 */
export function ImportStepper({ step, complete = false }: { step: 1 | 2 | 3; complete?: boolean }) {
  return (
    <ol
      aria-label={t('transfer.stepper.label')}
      data-homora="import-stepper"
      className="m-0 grid list-none grid-cols-3 gap-2 p-0"
    >
      {STEPS.map((item) => {
        const done = complete || step > item.id;
        const active = !complete && step === item.id;
        return (
          <li
            key={item.id}
            aria-current={active ? 'step' : undefined}
            className={cn(
              'flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition-colors',
              done && 'border-success/40 bg-success/10 text-foreground',
              active && 'border-primary/50 bg-primary/10 font-medium text-foreground',
              !done && !active && 'border-border bg-muted/20 text-muted-foreground',
            )}
          >
            {done && <Check className="size-3.5 shrink-0 text-success" aria-hidden="true" />}
            <span className="truncate">{t(item.label)}</span>
          </li>
        );
      })}
    </ol>
  );
}

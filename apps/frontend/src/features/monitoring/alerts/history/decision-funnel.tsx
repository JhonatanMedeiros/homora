import { Button } from '@homora/ui/button';
import type { AlertDecision } from '@homora/contracts';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

export type DecisionOutcome = AlertDecision['outcome'];

type Stage = {
  outcome: DecisionOutcome;
  labelKey:
    | 'alertCenter.funnel.suppressed'
    | 'alertCenter.funnel.discarded'
    | 'alertCenter.funnel.noChannels'
    | 'alertCenter.funnel.routed';
  dotClass: string;
  barClass: string;
};

const STAGES: Stage[] = [
  {
    outcome: 'suppressed',
    labelKey: 'alertCenter.funnel.suppressed',
    dotClass: 'bg-info',
    barClass: 'bg-info',
  },
  {
    outcome: 'discarded',
    labelKey: 'alertCenter.funnel.discarded',
    dotClass: 'bg-warning',
    barClass: 'bg-warning',
  },
  {
    outcome: 'no-channels',
    labelKey: 'alertCenter.funnel.noChannels',
    dotClass: 'bg-muted-foreground/60',
    barClass: 'bg-muted-foreground/45',
  },
  {
    outcome: 'routed',
    labelKey: 'alertCenter.funnel.routed',
    dotClass: 'bg-success',
    barClass: 'bg-success',
  },
];

type Props = {
  items: AlertDecision[];
  selected: DecisionOutcome | null;
  onSelect: (outcome: DecisionOutcome | null) => void;
};

/**
 * Guardrail funnel summarizing how loaded alert decisions passed through silences, discard rules,
 * channel availability and final delivery. Clicking any stage filters the decision list below.
 */
export function DecisionFunnel({ items, selected, onSelect }: Props) {
  if (items.length === 0) return null;

  const total = items.length;
  const counts: Record<DecisionOutcome, number> = {
    suppressed: 0,
    discarded: 0,
    'no-channels': 0,
    routed: 0,
  };
  for (const item of items) counts[item.outcome] += 1;

  return (
    <section
      aria-label={t('alertCenter.funnel.label')}
      data-homora="decision-funnel"
      className="overflow-hidden rounded-lg border bg-card"
    >
      <div className="grid grid-cols-2 divide-y divide-border/60 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
        <Button
          variant="ghost"
          size="xs"
          type="button"
          aria-pressed={selected === null}
          onClick={() => onSelect(null)}
          className={cn(
            'h-auto min-w-0 cursor-pointer flex-col items-start whitespace-normal font-normal gap-0.5 px-3.5 py-2.5 text-left outline-none transition-colors hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:min-h-11',
            selected === null && 'bg-primary/10',
          )}
        >
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-primary" />
            <span className="truncate">{t('alertCenter.funnel.evaluated')}</span>
          </span>
          <span className="text-lg leading-tight font-semibold tracking-tight tabular-nums">
            {total}
          </span>
        </Button>
        {STAGES.map((stage) => {
          const count = counts[stage.outcome];
          const share = Math.round((count / total) * 100);
          const active = selected === stage.outcome;
          return (
            <Button
              variant="ghost"
              size="xs"
              key={stage.outcome}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(active ? null : stage.outcome)}
              className={cn(
                'h-auto min-w-0 cursor-pointer flex-col items-start whitespace-normal font-normal gap-0.5 px-3.5 py-2.5 text-left outline-none transition-colors hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:min-h-11',
                active && 'bg-primary/10',
              )}
            >
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-2 shrink-0 rounded-full',
                    stage.dotClass,
                    count === 0 && 'opacity-35',
                  )}
                />
                <span className="truncate">{t(stage.labelKey)}</span>
              </span>
              <span className="flex items-baseline gap-1.5">
                <span className="text-lg leading-tight font-semibold tracking-tight tabular-nums">
                  {count}
                </span>
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {share}%
                </span>
              </span>
            </Button>
          );
        })}
      </div>
      <div
        aria-hidden="true"
        className="flex h-1 w-full overflow-hidden border-t border-border/40 bg-muted/40"
      >
        {STAGES.map((stage) => {
          const count = counts[stage.outcome];
          if (count === 0) return null;
          return (
            <span
              key={stage.outcome}
              className={cn('h-full transition-[flex-grow]', stage.barClass)}
              style={{ flexGrow: count }}
            />
          );
        })}
      </div>
    </section>
  );
}

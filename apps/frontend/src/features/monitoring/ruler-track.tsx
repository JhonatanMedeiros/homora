import { cn } from '@homora/ui/lib/utils';

export type RulerBlock = { key: string | number; left: number; width: number; className: string };

const percent = (fraction: number) => `${(fraction * 100).toFixed(3)}%`;

/** A 1px-bordered time track: the blocks on it and, when it has one, the "now" marker. */
export function RulerTrack({
  blocks,
  now,
  className,
}: {
  blocks: RulerBlock[];
  now?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn('relative block h-3 w-full rounded-sm border bg-muted', className)}
    >
      {blocks.map((block) => (
        <span
          key={block.key}
          className={cn('absolute inset-y-0 min-w-0.5 rounded-[2px]', block.className)}
          style={{ left: percent(block.left), width: percent(block.width) }}
        />
      ))}
      {now !== undefined && (
        <span
          data-now=""
          className="absolute -inset-y-1 w-px -translate-x-1/2 bg-primary"
          style={{ left: percent(now) }}
        />
      )}
    </span>
  );
}

/** Labels above a track. Those too near an edge are left out rather than cut off. */
export function RulerAxis({ ticks }: { ticks: { position: number; label: string }[] }) {
  return (
    <div aria-hidden="true" className="relative h-4 font-mono text-[11px] text-muted-foreground">
      {ticks
        .filter((tick) => tick.position >= 0.04 && tick.position <= 0.96)
        .map((tick) => (
          <span
            key={tick.position}
            className="absolute -translate-x-1/2 whitespace-nowrap"
            style={{ left: percent(tick.position) }}
          >
            {tick.label}
          </span>
        ))}
    </div>
  );
}

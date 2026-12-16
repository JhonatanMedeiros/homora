import { cn } from '@homora/ui/lib/utils';

type Props = {
  /** Occupancy percentage from 0 to 100. */
  percent: number;
  className?: string;
};

function fillTone(percent: number) {
  if (percent >= 90) return 'bg-destructive';
  if (percent >= 75) return 'bg-warning';
  return 'bg-primary';
}

/** Compact flat capacity bar shared by racks (U occupancy) and IPAM subnets (recorded ratio). */
export function UtilizationBar({ percent, className }: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div
      aria-hidden="true"
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className={cn('motion-bar-fill h-full rounded-full', fillTone(clamped))}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

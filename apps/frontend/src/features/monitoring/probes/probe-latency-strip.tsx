import type { Probe } from '@homora/shared';
import { Badge } from '@homora/ui/badge';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';
import type { useProbes } from './use-probes';

/** Comparative latency bar strip across measured probes, highlighting the connectivity reference. */
export function ProbeLatencyStrip({
  probes,
  statuses,
}: {
  probes: Probe[];
  statuses: NonNullable<ReturnType<typeof useProbes>['statuses']>;
}) {
  const measured = probes
    .map((probe) => ({
      probe,
      latency: statuses[probe.id]?.latencyMs ?? null,
      status: statuses[probe.id]?.status ?? 'unknown',
    }))
    .filter(
      (
        item,
      ): item is {
        probe: Probe;
        latency: number;
        status: 'available' | 'unavailable' | 'unknown';
      } => typeof item.latency === 'number' && item.latency >= 0,
    )
    .sort((a, b) => a.latency - b.latency);

  if (measured.length < 2) return null;
  const slowest = Math.max(1, ...measured.map((item) => item.latency));

  return (
    <section
      aria-label={t('probes.latency.title')}
      data-homora="probe-latency-strip"
      className="flex flex-col gap-2.5 rounded-xl border bg-card p-4"
    >
      <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {t('probes.latency.title')}
      </h2>
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {measured.map(({ probe, latency, status }) => {
          const pct = Math.max(4, Math.round((latency / slowest) * 100));
          return (
            <li
              key={probe.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs">
                <span className="truncate font-medium text-foreground">{probe.name}</span>
                {probe.connectivityReference && !probe.agent && (
                  <Badge variant="outline" className="text-[10px]">
                    {t('probes.reference.badge')}
                  </Badge>
                )}
                <span className="text-[11px] text-muted-foreground">
                  {probe.agent
                    ? t('probes.latency.agent', { name: probe.agent.name })
                    : t('probes.latency.local')}
                </span>
              </div>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {latency} ms
              </span>
              <div className="col-span-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  aria-hidden="true"
                  className={cn(
                    'h-full rounded-full transition-[width]',
                    status === 'unavailable'
                      ? 'bg-destructive'
                      : probe.connectivityReference
                        ? 'bg-info'
                        : 'bg-primary/75',
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

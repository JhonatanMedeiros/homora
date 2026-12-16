import { cn } from '@homora/ui/lib/utils';
import { formatNumber, t } from '@/i18n';
import type { ScreenProps } from './screen-props';
import { headline } from './health';
import { Block, MonitorRow, Panel, StateCountList, Subheading } from './parts';

function summaryTone(counts: ScreenProps['view']['counts'], stale: boolean, total: number) {
  if (counts.down > 0) return 'border-destructive/40 bg-destructive/5';
  if (counts.degraded > 0 || stale) return 'border-warning/40 bg-warning/5';
  if (total > 0 && counts.ok === total) return 'border-success/30';
  return '';
}

export function OverviewScreen({ view, stale }: ScreenProps) {
  const problems = ['down', 'degraded'].flatMap((state) =>
    view.monitors.filter((monitor) => monitor.state === state),
  );
  return (
    <>
      <Panel
        className={cn('flex flex-col gap-4', summaryTone(view.counts, stale, view.monitors.length))}
      >
        <p className="text-3xl font-semibold text-balance">{headline(view, stale)}</p>
        <StateCountList counts={view.counts} />
      </Panel>
      {view.stats && view.stats.sla.actualPct !== null && (
        <Panel>
          <Subheading>{t('tv.overview.availability')}</Subheading>
          <p className="text-3xl font-semibold tabular-nums">
            {formatNumber(view.stats.sla.actualPct, { maximumFractionDigits: 2 })}%
          </p>
        </Panel>
      )}
      {view.maintenance !== null && view.maintenance.length > 0 && (
        <Panel>
          <p>{t('tv.overview.maintenance', { count: view.maintenance.length })}</p>
        </Panel>
      )}
      {problems.some((monitor) => monitor.name !== null) && (
        <>
          <Block>
            <Subheading>{t('tv.overview.attention')}</Subheading>
          </Block>
          {problems.map((monitor) => (
            <MonitorRow key={monitor.id} monitor={monitor} />
          ))}
        </>
      )}
    </>
  );
}

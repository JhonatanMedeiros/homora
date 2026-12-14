import { STATE_LABEL, STATE_ORDER } from '@/features/workspace/states';
import { formatNumber, t } from '@/i18n';
import type { ScreenProps } from './screen-props';
import { headline } from './health';
import { Block, MonitorRow, Panel, Subheading } from './parts';

export function OverviewScreen({ view, stale }: ScreenProps) {
  const problems = ['down', 'degraded'].flatMap((state) =>
    view.monitors.filter((monitor) => monitor.state === state),
  );
  return (
    <>
      <Panel>
        <p className="text-3xl font-semibold text-balance">{headline(view, stale)}</p>
        <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
          {STATE_ORDER.map((state) => (
            <li key={state} className="flex flex-col">
              <span className="text-4xl font-semibold tabular-nums">
                {formatNumber(view.counts[state])}
              </span>
              <span className="text-sm text-muted-foreground">{t(STATE_LABEL[state])}</span>
            </li>
          ))}
        </ul>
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

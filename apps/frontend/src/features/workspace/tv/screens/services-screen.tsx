import { t } from '@/i18n';
import type { TvMonitor, TvState } from '../profiles/index';
import { Block, MonitorRow, Panel, StateCountList, Subheading } from './parts';

/** Services by group. With names hidden, each group says only how many are in each state. */
export function ServiceList({ monitors }: { monitors: TvMonitor[] }) {
  if (monitors.every((monitor) => monitor.name === null)) return <Totals monitors={monitors} />;
  const groups = [...new Set(monitors.map((monitor) => monitor.group))];
  return groups.map((group) => (
    <div key={group ?? ''}>
      {group !== null && (
        <Block className="mb-0 break-after-avoid">
          <Subheading>{group}</Subheading>
        </Block>
      )}
      {monitors
        .filter((monitor) => monitor.group === group)
        .map((monitor) => (
          <MonitorRow key={monitor.id} monitor={monitor} />
        ))}
    </div>
  ));
}

export function Totals({ monitors }: { monitors: TvMonitor[] }) {
  const counts: Record<TvState, number> = {
    ok: 0,
    down: 0,
    degraded: 0,
    maintenance: 0,
    unknown: 0,
  };
  for (const monitor of monitors) counts[monitor.state] += 1;
  return (
    <Panel>
      <p className="mb-3 text-lg">{t('tv.services.total', { count: monitors.length })}</p>
      <StateCountList counts={counts} />
    </Panel>
  );
}

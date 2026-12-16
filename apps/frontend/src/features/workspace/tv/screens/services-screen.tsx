import { STATE_LABEL, STATE_ORDER } from '@/features/workspace/states';
import { formatNumber, t } from '@/i18n';
import type { TvMonitor, TvState } from '../profiles/index';
import { Block, MonitorRow, Panel, Subheading } from './parts';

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
  const count = (state: TvState) => monitors.filter((monitor) => monitor.state === state).length;
  return (
    <Panel>
      <p className="mb-3 text-lg">{t('tv.services.total', { count: monitors.length })}</p>
      <ul className="flex flex-wrap gap-x-8 gap-y-3">
        {STATE_ORDER.map((state) => (
          <li key={state} className="flex flex-col">
            <span className="text-4xl font-semibold tabular-nums">
              {formatNumber(count(state))}
            </span>
            <span className="text-sm text-muted-foreground">{t(STATE_LABEL[state])}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

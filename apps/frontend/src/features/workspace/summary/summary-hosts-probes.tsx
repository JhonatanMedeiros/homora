import { Card, CardContent } from '@homora/ui/card';
import { HostsBlock, ProbesBlock } from '@/features/workspace/home-rail-blocks';
import { hostRailItems } from '@/features/topology/hosts';
import { t } from '@/i18n';
import type { SummaryView } from './summary-content';
import type { Drawing } from './summary-drawing';
import { Empty } from './summary-empty';
import { CapacitySummary } from './capacity-summary';

export const renderCapacity: (drawing: Drawing) => SummaryView = ({
  hasCapacity = true,
  navigate,
  shows,
}) => ({
  title: t('summaryWidgets.capacity'),
  absent: !hasCapacity,
  node: <CapacitySummary shows={shows} onManage={() => navigate('/manage/capacity')} />,
});

/** The hosts that run services, and the way to see one of them. */
export const renderHosts: (drawing: Drawing) => SummaryView = ({
  services,
  health,
  area,
  showHost,
}) => {
  const { connections, inventories } = area.hostData;
  const hosts = hostRailItems(services, connections, inventories, health.isDown);
  return {
    title: t('summaryWidgets.hosts'),
    absent: hosts.length === 0,
    rows: 1 + Math.ceil(hosts.length / 2),
    node:
      hosts.length > 0 ? (
        <Card className="py-3">
          <CardContent className="px-2">
            <HostsBlock items={hosts} onSelect={showHost} />
          </CardContent>
        </Card>
      ) : (
        <Empty title={t('summaryWidgets.hosts')} text={t('summarygrid.hosts.empty')} />
      ),
  };
};

/** The probes the widget was set to show, or all of them. */
export const renderProbes: (drawing: Drawing) => SummaryView = ({
  health,
  config,
  navigate,
  shows,
}) => {
  const title = t('summaryWidgets.probes');
  const chosen = config.probes ?? [];
  const probes = health.allProbes.filter(
    (probe) => chosen.length === 0 || chosen.includes(probe.name),
  );
  const open = () => navigate('/manage/probes');
  return {
    title,
    node:
      probes.length > 0 ? (
        <Card className="py-3">
          <CardContent className="px-2">
            <ProbesBlock items={probes} onOpen={open} shows={shows} />
          </CardContent>
        </Card>
      ) : chosen.length > 0 ? (
        <Empty title={title} text={t('summarygrid.probes.noneChosen')} />
      ) : (
        <Empty
          title={title}
          text={t('summarygrid.probes.empty')}
          action={{ label: t('summarygrid.probes.add'), onClick: open }}
        />
      ),
  };
};

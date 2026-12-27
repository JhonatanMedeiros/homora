/** The tree as a map on a wide screen and as an indented outline on a phone. */
import { use, type ComponentProps } from 'react';
import type { TopologyLink } from '@homora/contracts';
import { useIsMobile } from '@/hooks/use-mobile';
import { t } from '@/i18n';
import { MapContext } from './map-actions';
import { InternetNode } from './internet-node';
import { TopologyDiagram } from './topology-diagram';
import { Legend } from './topology-legend';
import { TopologyOutline } from './topology-outline';
import type { Item } from './tree';

type Props = ComponentProps<typeof TopologyOutline> & {
  extra: ComponentProps<typeof TopologyDiagram>['extra'];
  hot: ReadonlySet<TopologyLink['id']>;
  items: Item[];
};

export function TopologyDrawing({ extra, hot, ...props }: Props) {
  const phone = useIsMobile();
  const { linkRates, nodeRates } = use(MapContext);
  const rates =
    nodeRates.size > 0 ? (
      <p className="text-xs text-muted-foreground">{t('topo.legend.rates')}</p>
    ) : null;
  if (props.items.length === 0)
    return props.internet ? <InternetNode status={props.internet} className="w-fit" /> : null;
  if (phone)
    return (
      <>
        <TopologyOutline {...props} />
        {rates}
      </>
    );
  return (
    <>
      <TopologyDiagram {...props} extra={extra} hot={hot} />
      <Legend rated={linkRates.size > 0} />
      {rates}
    </>
  );
}

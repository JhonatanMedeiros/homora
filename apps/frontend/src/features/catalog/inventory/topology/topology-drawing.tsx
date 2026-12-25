/** The tree as a map on a wide screen and as an indented outline on a phone. */
import type { ComponentProps } from 'react';
import type { TopologyLink } from '@homora/contracts';
import { useIsMobile } from '@/hooks/use-mobile';
import { InternetNode, Legend, TopologyDiagram } from './topology-diagram';
import { TopologyOutline } from './topology-outline';
import type { Item } from './tree';

type Props = ComponentProps<typeof TopologyOutline> & {
  extra: ComponentProps<typeof TopologyDiagram>['extra'];
  hot: ReadonlySet<TopologyLink['id']>;
  items: Item[];
};

export function TopologyDrawing({ extra, hot, ...props }: Props) {
  const phone = useIsMobile();
  if (props.items.length === 0)
    return props.internet ? <InternetNode status={props.internet} className="w-fit" /> : null;
  if (phone) return <TopologyOutline {...props} />;
  return (
    <>
      <TopologyDiagram {...props} extra={extra} hot={hot} />
      <Legend />
    </>
  );
}

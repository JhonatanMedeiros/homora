/**
 * The drawing on a wide screen: lines in SVG behind nodes that are ordinary buttons, so keyboard
 * and touch need nothing of their own. It is one reading of the list, which says every link in
 * words.
 */
import { use } from 'react';
import type { Topology, TopologyLink } from '@homora/contracts';
import type { InternetStatus } from '@/features/monitoring/network/index';
import { t } from '@/i18n';
import { DiagramBoxes } from './diagram-boxes';
import { InternetNode } from './internet-node';
import { MapContext } from './map-actions';
import { nodeFacts } from './node-facts';
import { TopologyLines } from './topology-lines';
import { layout, NODE, RATED, type Item } from './tree';

const PAD = 8;
/** By the lines of the tallest box, from two: its name, what it says and its traffic. */
const HEIGHTS = [NODE.height, 56, 72, 88];

type Props = {
  view: Topology['view'];
  items: readonly Item[];
  extra: readonly TopologyLink[];
  internet: InternetStatus | null;
  internetState: string;
  selected: string | null;
  /** Links on the way from the chosen node to the start of its tree. */
  hot: ReadonlySet<string>;
  onSelect: (id: string) => void;
  onToggle: (id: string) => void;
};

export function TopologyDiagram({
  view,
  items,
  extra,
  internet,
  internetState,
  selected,
  hot,
  onSelect,
  onToggle,
}: Props) {
  const { nodeRates } = use(MapContext);
  const rated = nodeRates.size > 0;
  const lines = items.map((item) =>
    item.kind === 'node' && item.node.kind !== 'internet'
      ? 1 + nodeFacts(item).length + (nodeRates.has(item.node.id) ? 1 : 0)
      : 2,
  );
  const boxHeight = HEIGHTS[Math.max(rated ? 3 : 2, ...lines) - 2]!;
  const { at, width, height } = layout(
    items,
    internet ? 1 : 0,
    boxHeight,
    rated ? RATED.gap : undefined,
  );
  const first = items[0] && at.get(items[0].id);
  return (
    <div
      role="group"
      // The region scrolls, so the keyboard has to be able to reach it.
      tabIndex={0}
      aria-label={t('topo.diagram', { view: t(`topo.view.${view}`) })}
      className="max-h-[70vh] max-w-full overflow-auto rounded-xl border bg-card/40 outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative" style={{ width: width + PAD * 3, height: height + PAD * 2 }}>
        <svg aria-hidden="true" width="100%" height="100%" className="absolute inset-0">
          <TopologyLines
            items={items}
            extra={extra}
            at={at}
            hot={hot}
            height={boxHeight}
            stub={rated ? RATED.stub : 0}
          />
        </svg>
        {internet && first ? (
          <InternetNode
            status={internet}
            className="absolute"
            style={{ left: PAD, top: first.y + PAD, width: NODE.width, height: boxHeight }}
          />
        ) : null}
        <DiagramBoxes
          items={items}
          at={at}
          pad={PAD}
          height={boxHeight}
          internetState={internetState}
          selected={selected}
          onSelect={onSelect}
          onToggle={onToggle}
        />
      </div>
    </div>
  );
}

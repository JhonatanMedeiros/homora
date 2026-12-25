/** Everything recorded about the chosen node, under the drawing. */
import { Button } from '@homora/ui/button';
import { X } from 'lucide-react';
import type { Topology, TopologyNode } from '@homora/contracts';
import { t } from '@/i18n';
import { NodeEntry } from './node-entry';
import { nodesById } from './topology-text';

/**
 * Brought into view, since the tree above may be taller than the screen. One function for all
 * renders, so that a refresh does not take back a person who scrolled on.
 */
const reveal = (element: HTMLElement | null) => element?.scrollIntoView?.({ block: 'nearest' });

export function TopologyDetail({
  data,
  node,
  onClose,
}: {
  data: Topology;
  node: TopologyNode;
  onClose: () => void;
}) {
  const nodes = nodesById(data);
  const incoming = new Set(
    data.links.filter((link) => link.to === node.id).map((link) => link.from),
  );
  return (
    <section
      aria-label={t('topo.details', { name: node.name })}
      // Choosing another node is a new section, which is revealed in turn.
      key={node.id}
      ref={reveal}
      className="flex min-w-0 flex-col items-end gap-1"
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="pointer-coarse:h-11"
        onClick={onClose}
      >
        <X aria-hidden="true" />
        {t('topo.close')}
      </Button>
      <ul className="m-0 w-full list-none p-0">
        <NodeEntry
          node={node}
          links={data.links.filter((link) => link.from === node.id)}
          entries={data.links.filter((link) => link.to === node.id && link.kind === 'internet')}
          incoming={[...incoming].map((id) => nodes.get(id)!)}
          nodes={nodes}
        />
      </ul>
    </section>
  );
}

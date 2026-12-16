/** How a node reads, on the canvas and in the list beside it. */
import type { DiagramNode } from '@homora/contracts';
import { t } from '@/i18n/index';

export const nodeTitle = (node: DiagramNode) =>
  node.label.trim() || t(`inventory.diagrams.kind.${node.kind}`);

/** The kind of thing, what became of what it points at, and what a monitor last saw. */
export function nodeFacts(node: DiagramNode) {
  return [
    t(`inventory.diagrams.kind.${node.kind}`),
    node.reference === 'archived' || node.reference === 'missing'
      ? t(`inventory.diagrams.reference.${node.reference}`)
      : '',
    node.observed
      ? t(
          node.observed.stale ? 'inventory.diagrams.observedStale' : 'inventory.diagrams.observed',
          {
            status: t(`inventory.status.${node.observed.status}`),
          },
        )
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

import type { DiagramNode } from '@homora/contracts';
import { t } from '@/i18n/index';
import { DiagramLineLabels, DiagramLines } from './diagram-lines';
import type { Drawing } from './diagram-model';
import { DiagramNodeShape } from '../diagram-views/index';
import { FRAME, type ViewBox } from '../diagram-views/index';
import { useDiagramDrag } from '../diagram-views/index';

export type Selection = { type: 'node' | 'edge'; id: string } | null;

type Props = {
  drawing: Drawing;
  view: ViewBox;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onMove: (id: string, dx: number, dy: number) => void;
  onRemove: (id: string) => void;
};

/** Groups are drawn first, so what they frame stays on top of them. */
const layered = (nodes: readonly DiagramNode[]) => [
  ...nodes.filter((node) => node.kind === 'group'),
  ...nodes.filter((node) => node.kind !== 'group'),
];

export function DiagramCanvas({ drawing, view, selection, onSelect, onMove, onRemove }: Props) {
  const { drag, start, track, finish, cancel } = useDiagramDrag(view, onMove);
  const panning = drag && drag.node === null ? drag : null;
  const nodes = layered(drawing.nodes).map((node) =>
    drag?.node === node.id
      ? Object.assign({}, node, { x: node.x + drag.dx, y: node.y + drag.dy })
      : node,
  );
  const box = [
    view.x - (panning?.dx ?? 0),
    view.y - (panning?.dy ?? 0),
    FRAME.width / view.zoom,
    FRAME.height / view.zoom,
  ].join(' ');
  return (
    <svg
      role="group"
      aria-label={t('inventory.diagrams.canvas', { name: drawing.name })}
      viewBox={box}
      className="aspect-[8/5] w-full touch-none rounded-lg border bg-background"
      onPointerDown={(event) => {
        onSelect(null);
        start(null)(event);
      }}
      onPointerMove={track}
      onPointerUp={finish}
      onPointerCancel={cancel}
    >
      <DiagramLines
        nodes={nodes}
        edges={drawing.edges}
        selected={selection?.type === 'edge' ? selection.id : null}
        onSelect={(id) => onSelect({ type: 'edge', id })}
      />
      {nodes.map((node) => (
        <DiagramNodeShape
          key={node.id}
          node={node}
          selected={selection?.id === node.id}
          onSelect={() => onSelect({ type: 'node', id: node.id })}
          onMove={(dx, dy) => onMove(node.id, dx, dy)}
          onRemove={() => onRemove(node.id)}
          onPointerDown={(event) => {
            onSelect({ type: 'node', id: node.id });
            start(node.id)(event);
          }}
        />
      ))}
      <DiagramLineLabels nodes={nodes} edges={drawing.edges} />
    </svg>
  );
}

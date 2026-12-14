import type { DiagramEdge, DiagramNode } from '@homora/contracts';

const centre = (node: DiagramNode) => ({
  x: node.x + node.width / 2,
  y: node.y + node.height / 2,
});

/** Lines a person drew. They are a picture, not something observed, and they change nothing. */
export function DiagramLines({
  nodes,
  edges,
  selected,
  onSelect,
}: {
  nodes: readonly DiagramNode[];
  edges: readonly DiagramEdge[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  return (
    <g aria-hidden="true">
      {edges.map((edge) => {
        const from = byId.get(edge.from);
        const to = byId.get(edge.to);
        if (!from || !to) return null;
        const start = centre(from);
        const end = centre(to);
        const line = { x1: start.x, y1: start.y, x2: end.x, y2: end.y };
        return (
          <g
            key={edge.id}
            className="cursor-pointer"
            onPointerDown={(event) => {
              event.stopPropagation();
              onSelect(edge.id);
            }}
          >
            <line {...line} className="stroke-transparent" strokeWidth={14} />
            <line
              {...line}
              className={selected === edge.id ? 'stroke-primary' : 'stroke-muted-foreground'}
              strokeWidth={selected === edge.id ? 3 : 1.5}
            />
          </g>
        );
      })}
    </g>
  );
}

/** Line labels sit above the nodes, so none is hidden by what it joins. */
export function DiagramLineLabels({
  nodes,
  edges,
}: {
  nodes: readonly DiagramNode[];
  edges: readonly DiagramEdge[];
}) {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  return (
    <g aria-hidden="true" className="pointer-events-none select-none">
      {edges.map((edge) => {
        const from = byId.get(edge.from);
        const to = byId.get(edge.to);
        if (!from || !to || !edge.label) return null;
        return (
          <text
            key={edge.id}
            x={(centre(from).x + centre(to).x) / 2}
            y={(centre(from).y + centre(to).y) / 2}
            textAnchor="middle"
            dominantBaseline="middle"
            paintOrder="stroke"
            strokeWidth={4}
            className="fill-foreground stroke-background text-xs"
          >
            {edge.label}
          </text>
        );
      })}
    </g>
  );
}

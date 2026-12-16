import { HostMapEdges } from '@/features/topology/map-canvas/host-map-edges';

import { useHostMapDiagram, type Props } from '../map-editing/index';
import { renderContainer } from './host-map-containers';

export function HostMapDiagram(props: Props) {
  const base = useHostMapDiagram(props);
  const { layout, zoom, diagram, edges, focus, draftPath } = base;
  return (
    <div style={{ width: layout.width * zoom, height: layout.height * zoom }} className="shrink-0">
      <div
        ref={diagram}
        style={{
          width: layout.width,
          height: layout.height,
          transform: `scale(${zoom})`,
          transformOrigin: '0 0',
        }}
        className="relative"
      >
        {(edges.length > 0 || draftPath) && (
          <HostMapEdges
            width={layout.width}
            height={layout.height}
            edges={edges}
            focus={focus}
            draft={draftPath}
          />
        )}
        {layout.containers.map((container) => renderContainer(base, container))}
      </div>
    </div>
  );
}

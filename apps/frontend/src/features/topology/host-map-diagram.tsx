import { HostMapEdges } from '@/features/topology/host-map-edges';

import { useHostMapDiagram, type Props } from './use-host-map-diagram';
import { serviceRenderer } from './host-map-tiles';
import { guestRenderer } from './host-map-guests';
import { containerRenderer } from './host-map-containers';

export function HostMapDiagram(props: Props) {
  const base = useHostMapDiagram(props);
  const renderService = serviceRenderer(base);
  const renderGuest = guestRenderer(base, renderService);
  const renderContainer = containerRenderer(base, renderService, renderGuest);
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
        {layout.containers.map(renderContainer)}
      </div>
    </div>
  );
}

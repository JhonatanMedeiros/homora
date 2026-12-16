import { cn } from '@homora/ui/lib/utils';
import type { MapEdge } from '@/features/topology/map-layout/index';

type Props = {
  width: number;
  height: number;
  edges: (MapEdge & { broken: boolean })[];
  /** The service being pointed at or selected; its edges stand out and the others fade. */
  focus: number | null;
  /** Path of the connection being dragged. */
  draft: string | null;
};

/**
 * Dependency arrows, pointing at what a service needs. Decorative: the details panel and the host
 * list say the same in words. A dependency that is down is dashed as well as red.
 */
export function HostMapEdges({ width, height, edges, focus, draft }: Props) {
  const touches = (edge: MapEdge) => edge.serviceId === focus || edge.dependsOnId === focus;
  const anyFocused = focus !== null && edges.some((edge) => touches(edge));
  return (
    <svg
      aria-hidden="true"
      width={width}
      height={height}
      className="pointer-events-none absolute top-0 left-0 z-10 overflow-visible text-muted-foreground"
    >
      <defs>
        <marker
          id="map-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="8"
          markerHeight="8"
          markerUnits="userSpaceOnUse"
          orient="auto-start-reverse"
        >
          <path d="M1 1 9 5 1 9z" fill="context-stroke" />
        </marker>
      </defs>
      {edges.map((edge) => {
        const active = anyFocused && touches(edge);
        return (
          <path
            key={`${edge.serviceId}-${edge.dependsOnId}`}
            d={edge.d}
            fill="none"
            stroke="currentColor"
            strokeWidth={active ? 2.5 : 1.5}
            strokeOpacity={active ? 1 : anyFocused ? 0.15 : 0.6}
            strokeDasharray={edge.broken ? '6 5' : undefined}
            markerEnd="url(#map-arrow)"
            opacity={anyFocused && !active ? 0.5 : 1}
            className={cn(active && 'text-accent-text', edge.broken && 'text-destructive')}
          />
        );
      })}
      {draft && (
        <path
          d={draft}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeDasharray="2 5"
          className="text-accent-text"
        />
      )}
    </svg>
  );
}

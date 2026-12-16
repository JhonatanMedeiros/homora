import {
  MAP,
  type MapContainer,
  type MapLayout,
  type MapRect,
} from '@/features/topology/map-layout/map-layout';

/** Where the user left each container, by container id, in map units. */
export type MapPositions = Record<string, { x: number; y: number }>;

const move = <T extends MapRect>(rect: T, dx: number, dy: number): T => ({
  ...rect,
  x: rect.x + dx,
  y: rect.y + dy,
});

const place = (container: MapContainer, x: number, y: number): MapContainer => {
  const dx = x - container.x;
  const dy = y - container.y;
  return {
    ...move(container, dx, dy),
    guests: container.guests.map((guest) => ({
      ...move(guest, dx, dy),
      services: guest.services.map((item) => move(item, dx, dy)),
    })),
    services: container.services.map((item) => move(item, dx, dy)),
  };
};

/**
 * The automatic layout with the user's positions applied. A container without a saved position (a
 * new node or group) goes in a row below the saved ones, so it never hides what was arranged. The
 * order of containers, and therefore of keyboard focus, does not change.
 */
export function arrangeLayout(layout: MapLayout, positions: MapPositions | null): MapLayout {
  if (!positions) return layout;
  const saved = (container: MapContainer) =>
    Object.hasOwn(positions, container.id) ? positions[container.id] : undefined;
  if (!layout.containers.some(saved)) return layout;
  const below = Math.max(
    ...layout.containers.map((container) => {
      const at = saved(container);
      return at ? at.y + container.h + MAP.nodeGap : 0;
    }),
  );
  let next = 0;
  const containers = layout.containers.map((container) => {
    const at = saved(container);
    if (at) return place(container, at.x, at.y);
    const x = next;
    next += container.w + MAP.nodeGap;
    return place(container, x, below);
  });
  return {
    containers,
    width: Math.max(...containers.map((item) => item.x + item.w)),
    height: Math.max(...containers.map((item) => item.y + item.h)),
  };
}

/**
 * Every container's current position with one of them moved. `offset` is added to all of them: the
 * first move uses it to keep the centred automatic layout where it was on screen.
 */
export function moveContainer(
  layout: MapLayout,
  id: string,
  dx: number,
  dy: number,
  offset?: { x: number; y: number },
): MapPositions {
  const shift = offset ?? { x: 0, y: 0 };
  return Object.fromEntries(
    layout.containers.map((container) => {
      const own = container.id === id;
      return [
        container.id,
        {
          x: Math.max(0, Math.round(container.x + shift.x + (own ? dx : 0))),
          y: Math.max(0, Math.round(container.y + shift.y + (own ? dy : 0))),
        },
      ];
    }),
  );
}

/** The smallest rectangle around every container; what "Fit" has to show. */
export function layoutBounds(layout: MapLayout): MapRect {
  if (layout.containers.length === 0) return { x: 0, y: 0, w: layout.width, h: layout.height };
  const x = Math.min(...layout.containers.map((item) => item.x));
  const y = Math.min(...layout.containers.map((item) => item.y));
  return { x, y, w: layout.width - x, h: layout.height - y };
}

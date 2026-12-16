import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { moveContainer, type MapPositions } from '@/features/topology/map-layout/index';
import type { MapLayout } from '@/features/topology/map-layout/index';

/** Map units moved by one arrow key, and with Shift. */
export const MOVE_STEP = 20;
export const MOVE_BIG_STEP = 100;
/** Pixels the pointer travels before a press becomes a drag. */
const SLOP = 4;

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export type ContainerMoves = {
  /** Added to every container on a move, to keep the centred automatic layout in place. */
  offset: () => { x: number; y: number };
  preview: (positions: MapPositions | null) => void;
  commit: (positions: MapPositions) => void;
};

type Drag = {
  id: string;
  x: number;
  y: number;
  layout: MapLayout;
  offset: { x: number; y: number };
  moved: MapPositions | null;
};

/** Moving a container by its header: with the pointer, or with the arrow keys on its handle. */
export function useContainerDrag(layout: MapLayout, zoom: number, moves?: ContainerMoves) {
  const drag = useRef<Drag | null>(null);

  const finish = (save: boolean) => {
    const current = drag.current;
    drag.current = null;
    if (!current?.moved || !moves) return;
    if (save) moves.commit(current.moved);
    else moves.preview(null);
  };

  const headerProps = (id: string) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const button = (event.target as HTMLElement).closest('button');
      // Buttons in the header keep their own press; only the handle starts a move.
      if (!moves || event.button > 0 || (button && button.dataset.mapGrip === undefined)) return;
      // A touch that is not on the handle pans the map.
      if (event.pointerType === 'touch' && !button) return;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      drag.current = {
        id,
        x: event.clientX,
        y: event.clientY,
        layout,
        offset: moves.offset(),
        moved: null,
      };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = drag.current;
      if (!current || !moves) return;
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      if (!current.moved && Math.abs(dx) + Math.abs(dy) <= SLOP) return;
      current.moved = moveContainer(
        current.layout,
        current.id,
        dx / zoom,
        dy / zoom,
        current.offset,
      );
      moves.preview(current.moved);
    },
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
  });

  const onGripKeyDown = (id: string) => (event: KeyboardEvent) => {
    const direction = KEYS[event.key];
    if (!moves || !direction) return;
    event.preventDefault();
    const step = event.shiftKey ? MOVE_BIG_STEP : MOVE_STEP;
    moves.commit(
      moveContainer(layout, id, direction[0] * step, direction[1] * step, moves.offset()),
    );
  };

  return { headerProps, onGripKeyDown };
}

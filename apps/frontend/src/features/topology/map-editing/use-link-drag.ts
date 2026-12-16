import { useRef, useState, type PointerEvent, type RefObject } from 'react';

/** Pixels the pointer travels before a press on the handle becomes a drag. */
const SLOP = 4;

/** The line being drawn from a service, in map units. */
export type LinkDraft = { from: number; x: number; y: number };

/**
 * Dragging from a service's handle to the service it depends on. A press without a drag is left to
 * the click, which starts the same choice without a drag.
 */
export function useLinkDrag(
  diagram: RefObject<HTMLElement | null>,
  zoom: number,
  onLink: (from: number, to: number) => void,
) {
  const start = useRef<{ from: number; x: number; y: number; dragged: boolean } | null>(null);
  const dragged = useRef(false);
  const [draft, setDraft] = useState<LinkDraft | null>(null);

  const stop = () => {
    start.current = null;
    setDraft(null);
  };

  const handleProps = (from: number) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button > 0) return;
      dragged.current = false;
      start.current = { from, x: event.clientX, y: event.clientY, dragged: false };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = start.current;
      const origin = diagram.current?.getBoundingClientRect();
      if (!current || !origin) return;
      if (
        !current.dragged &&
        Math.abs(event.clientX - current.x) + Math.abs(event.clientY - current.y) <= SLOP
      )
        return;
      current.dragged = true;
      dragged.current = true;
      setDraft({
        from: current.from,
        x: (event.clientX - origin.left) / zoom,
        y: (event.clientY - origin.top) / zoom,
      });
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const current = start.current;
      stop();
      if (!current?.dragged) return;
      const target = document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<HTMLElement>('[data-service-id]');
      const to = Number(target?.dataset.serviceId);
      if (target && diagram.current?.contains(target) && to !== current.from)
        onLink(current.from, to);
    },
    onPointerCancel: stop,
  });

  return { draft, handleProps, dragged };
}

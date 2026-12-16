import { useState, type PointerEvent } from 'react';
import { FRAME, type ViewBox } from './diagram-view-box';

type Drag = { node: string | null; fromX: number; fromY: number; dx: number; dy: number };

/** Dragging a node moves it; dragging the background moves the view. */
export function useDiagramDrag(
  view: ViewBox,
  onMove: (id: string, dx: number, dy: number) => void,
) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const start = (node: string | null) => (event: PointerEvent) => {
    event.stopPropagation();
    const frame = event.currentTarget.closest('svg') ?? event.currentTarget;
    frame.setPointerCapture?.(event.pointerId);
    setDrag({ node, fromX: event.clientX, fromY: event.clientY, dx: 0, dy: 0 });
  };
  /** Screen pixels to diagram units; the frame keeps the aspect ratio of `FRAME`. */
  const track = (event: PointerEvent<SVGSVGElement>) => {
    if (!drag) return;
    const width = event.currentTarget.getBoundingClientRect().width || FRAME.width;
    const scale = FRAME.width / view.zoom / width;
    const dx = Math.round((event.clientX - drag.fromX) * scale);
    const dy = Math.round((event.clientY - drag.fromY) * scale);
    setDrag({ ...drag, dx, dy });
  };
  const finish = () => {
    if (drag?.node) onMove(drag.node, drag.dx, drag.dy);
    else if (drag) view.pan(-drag.dx, -drag.dy);
    setDrag(null);
  };
  return { drag, start, track, finish, cancel: () => setDrag(null) };
}

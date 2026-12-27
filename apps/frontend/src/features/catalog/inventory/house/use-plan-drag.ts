/**
 * Dragging on the plan. On touch only what is already selected moves, so a swipe elsewhere still
 * scrolls the page and a long press still opens the menu.
 */
import { useRef, useState, type MouseEvent, type PointerEvent } from 'react';

export type DragTarget = { type: 'room' | 'size' | 'point'; id: string };
export type Offset = DragTarget & { dx: number; dy: number };

type Held = {
  target: DragTarget;
  pointer: number;
  x: number;
  y: number;
  /** Metres for each screen pixel. */
  scale: number;
  threshold: number;
  offset: Offset;
};

export function usePlanDrag(width: number, commit: (offset: Offset) => void) {
  const held = useRef<Held | null>(null);
  const moved = useRef(false);
  const [offset, setOffset] = useState<Offset | null>(null);
  const cancel = () => {
    held.current = null;
    setOffset(null);
  };
  /** A new press: what ended before it has nothing left to swallow. */
  const press = () => {
    moved.current = false;
  };
  const start = (target: DragTarget, selected: boolean) => (event: PointerEvent) => {
    if (event.button !== 0 || (event.pointerType === 'touch' && !selected)) return;
    const plan = event.currentTarget.closest('[data-plan]')!;
    held.current = {
      target,
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scale: width / (plan.getBoundingClientRect().width || width),
      threshold: event.pointerType === 'touch' ? 8 : 4,
      offset: { ...target, dx: 0, dy: 0 },
    };
  };
  const track = (event: PointerEvent) => {
    const drag = held.current;
    if (!drag || drag.pointer !== event.pointerId) return;
    // Let go outside the plan before the drag had taken the pointer.
    if (event.buttons === 0) return cancel();
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!moved.current) {
      if (Math.hypot(dx, dy) < drag.threshold) return;
      moved.current = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    drag.offset = { ...drag.target, dx: dx * drag.scale, dy: dy * drag.scale };
    setOffset(drag.offset);
  };
  const finish = () => {
    if (held.current && moved.current) commit(held.current.offset);
    cancel();
  };
  /** The click that ends a drag selects nothing and changes no wall. */
  const swallowClick = (event: MouseEvent) => {
    // A click from the keyboard has no presses behind it and is never the end of a drag.
    if (!moved.current || event.detail === 0) return;
    moved.current = false;
    event.preventDefault();
    event.stopPropagation();
  };
  /** For a long press that opened the menu: the press is not a drag, and its release no click. */
  const interrupt = () => {
    moved.current = true;
    cancel();
  };
  return { offset, press, start, track, finish, cancel, swallowClick, interrupt };
}
export type PlanDrag = ReturnType<typeof usePlanDrag>;

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import type { MapLayout, MapRect } from '@/features/topology/map-layout/index';
import { AUTO_ZOOM, ZOOM, clampZoom, fitZoom } from '@/features/topology/map-layout/index';
import { layoutBounds } from '@/features/topology/map-layout/index';

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** How fast Ctrl or Cmd with the wheel (and a trackpad pinch) changes the zoom. */
const WHEEL_ZOOM = 0.002;
/** Space the canvas keeps around the diagram (padding) and under it (the floating toolbar). */
const FIT_SIDE = 48;
const FIT_VERTICAL = 120;
/** Distance a revealed tile keeps from the edge of the viewport. */
const EDGE = 24;

/** The part of the diagram that is on screen, in map units (can reach past the diagram). */
export type VisibleRect = MapRect;

/**
 * Owns the map canvas camera: zoom, fit/reset, mouse panning, the visible rectangle for the
 * minimap, and scrolling a tile out from under the details panel. The first time the map has
 * something to draw it fits itself to the window.
 */
export function useHostMapViewport(layout: MapLayout) {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const moved = useRef(false);
  const fitted = useRef(false);
  // A new diagram mounts the canvas, so the listeners below follow this layout.
  const boundLayout = useRef(layout);
  const [zoom, setZoom] = useState<number>(ZOOM.default);
  const [visible, setVisible] = useState<VisibleRect | null>(null);

  const scrollTo = (left: number, top: number, smooth = true) =>
    viewport.current?.scrollTo({
      left,
      top,
      behavior: smooth && !reducedMotion() ? 'smooth' : 'auto',
    });
  const fitValue = useCallback(
    (range: { min: number; max: number } = AUTO_ZOOM) => {
      const box = viewport.current;
      const area = layoutBounds(layout);
      return box
        ? fitZoom(
            { width: area.w, height: area.h },
            box.clientWidth - FIT_SIDE,
            box.clientHeight - FIT_VERTICAL,
            range,
          )
        : ZOOM.default;
    },
    [layout],
  );
  // The first time there is something to draw, fit it: smaller when it overflows the window,
  // larger (up to `ZOOM.max`) when a wide window would leave it small. Measuring happens when the
  // canvas is attached, because its size is not known while rendering.
  const bindViewport = useCallback(
    (node: HTMLDivElement | null) => {
      viewport.current = node;
      if (fitted.current || !node || layout.width === 0 || node.clientWidth === 0) return;
      fitted.current = true;
      const wanted = fitValue();
      if (wanted !== ZOOM.default) setZoom(wanted);
    },
    [layout, fitValue],
  );
  /** Shows everything, going smaller than the map would pick on its own if it has to. */
  const fit = () => {
    const next = fitValue({ min: ZOOM.min, max: AUTO_ZOOM.max });
    const area = layoutBounds(layout);
    setZoom(next);
    scrollTo(area.x * next, area.y * next);
  };
  const reset = () => {
    setZoom(ZOOM.default);
    scrollTo(0, 0);
  };

  const measure = useCallback(() => {
    const box = viewport.current?.getBoundingClientRect();
    const diagram = content.current?.getBoundingClientRect();
    if (!box || !diagram || box.width === 0) return;
    setVisible({
      x: (box.left - diagram.left) / zoom,
      y: (box.top - diagram.top) / zoom,
      w: box.width / zoom,
      h: box.height / zoom,
    });
  }, [zoom]);

  useEffect(() => {
    boundLayout.current = layout;
    const box = viewport.current;
    if (!box) return;
    measure();
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    box.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [measure, layout]);

  // Ctrl or Cmd with the wheel zooms around the pointer. The listener cannot be passive, or the
  // browser would zoom the whole page as well.
  const anchor = useRef<{ x: number; y: number; clientX: number; clientY: number } | null>(null);
  const zoomNow = useRef(zoom);
  useLayoutEffect(() => {
    zoomNow.current = zoom;
    const point = anchor.current;
    const box = viewport.current;
    const origin = content.current?.getBoundingClientRect();
    anchor.current = null;
    if (!point || !box || !origin) return;
    box.scrollLeft += origin.left + point.x * zoom - point.clientX;
    box.scrollTop += origin.top + point.y * zoom - point.clientY;
  }, [zoom]);
  useEffect(() => {
    boundLayout.current = layout;
    const box = viewport.current;
    if (!box) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const origin = content.current?.getBoundingClientRect();
      const current = zoomNow.current;
      const next = clampZoom(current * Math.exp(-event.deltaY * WHEEL_ZOOM));
      if (!origin || next === current) return;
      anchor.current = {
        x: (event.clientX - origin.left) / current,
        y: (event.clientY - origin.top) / current,
        clientX: event.clientX,
        clientY: event.clientY,
      };
      zoomNow.current = next;
      setZoom(next);
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
    // The viewport element can appear after the first render, together with a layout.
  }, [layout]);

  /** Centres the viewport on a point of the diagram (map units). */
  const panTo = (x: number, y: number) => {
    const box = viewport.current;
    const diagram = content.current;
    if (!box || !diagram) return;
    const view = box.getBoundingClientRect();
    const origin = diagram.getBoundingClientRect();
    scrollTo(
      box.scrollLeft + origin.left + x * zoom - (view.left + view.width / 2),
      box.scrollTop + origin.top + y * zoom - (view.top + view.height / 2),
      false,
    );
  };

  /** Scrolls the least that brings a rectangle into view, keeping `inset` free on the right. */
  const reveal = (rect: MapRect, inset = 0) => {
    const box = viewport.current;
    const diagram = content.current;
    if (!box || !diagram) return;
    const view = box.getBoundingClientRect();
    const origin = diagram.getBoundingClientRect();
    const left = origin.left + rect.x * zoom;
    const top = origin.top + rect.y * zoom;
    const right = left + rect.w * zoom;
    const bottom = top + rect.h * zoom;
    const freeRight = view.right - inset - EDGE;
    let dx = 0;
    let dy = 0;
    if (right > freeRight) dx = right - freeRight;
    if (left - dx < view.left + EDGE) dx = left - view.left - EDGE;
    if (bottom > view.bottom - FIT_VERTICAL / 2) dy = bottom - (view.bottom - FIT_VERTICAL / 2);
    if (top - dy < view.top + EDGE) dy = top - view.top - EDGE;
    if (dx !== 0 || dy !== 0) scrollTo(box.scrollLeft + dx, box.scrollTop + dy);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const box = viewport.current;
    const target = event.target as HTMLElement;
    if (!box || event.pointerType !== 'mouse' || event.button > 0) return;
    // Menus are portals: their events reach React here although they are not on the canvas.
    if (!box.contains(target) || target.closest('button, [data-map-grip]')) return;
    moved.current = false;
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      left: box.scrollLeft,
      top: box.scrollTop,
    };
    box.setPointerCapture?.(event.pointerId);
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    const box = viewport.current;
    if (!start || !box) return;
    if (Math.abs(event.clientX - start.x) + Math.abs(event.clientY - start.y) > 4)
      moved.current = true;
    box.scrollLeft = start.left - (event.clientX - start.x);
    box.scrollTop = start.top - (event.clientY - start.y);
  };
  const endDrag = () => {
    drag.current = null;
  };

  return {
    viewport: bindViewport,
    content,
    moved,
    zoom,
    setZoom,
    visible,
    fit,
    reset,
    panTo,
    reveal,
    onPointerDown,
    onPointerMove,
    endDrag,
  };
}

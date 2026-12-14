import { useState } from 'react';
import type { DiagramNode } from '@homora/contracts';
import { useIsMobile } from '@/hooks/use-mobile';

/** The part of the plane that fits in the frame at full size, in diagram units. */
export const FRAME = { width: 960, height: 600 };
const clampZoom = (zoom: number) => Math.min(4, Math.max(0.2, zoom));

export type ViewBox = ReturnType<typeof useViewBox>;

/** Where the person is looking: pan and zoom, never stored with the drawing. */
export function useViewBox() {
  const mobile = useIsMobile();
  // A narrow frame starts closer, so that elements are large enough to touch.
  const [view, setView] = useState(() => ({ x: -40, y: -40, zoom: mobile ? 2 : 1 }));
  return {
    ...view,
    pan: (dx: number, dy: number) =>
      setView((held) => ({ ...held, x: held.x + dx, y: held.y + dy })),
    zoomBy: (factor: number) =>
      setView((held) => {
        const zoom = clampZoom(held.zoom * factor);
        // The middle of the frame stays where it is.
        const shift = (size: number) => (size / held.zoom - size / zoom) / 2;
        return { x: held.x + shift(FRAME.width), y: held.y + shift(FRAME.height), zoom };
      }),
    fit: (nodes: readonly DiagramNode[]) => {
      if (nodes.length === 0) return setView({ x: -40, y: -40, zoom: 1 });
      const left = Math.min(...nodes.map((node) => node.x));
      const top = Math.min(...nodes.map((node) => node.y));
      const width = Math.max(...nodes.map((node) => node.x + node.width)) - left;
      const height = Math.max(...nodes.map((node) => node.y + node.height)) - top;
      const zoom = clampZoom(Math.min(1, FRAME.width / (width + 80), FRAME.height / (height + 80)));
      setView({
        x: left + width / 2 - FRAME.width / zoom / 2,
        y: top + height / 2 - FRAME.height / zoom / 2,
        zoom,
      });
    },
  };
}

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export type IndicatorRect = {
  left: number;
  width: number;
  /** False on the very first measurement so the indicator appears in place without flying in. */
  animate: boolean;
};

/**
 * Tracks the active item inside a horizontal tab or nav container so a single indicator can glide
 * smoothly between items, and scrolls the active item into view when the strip overflows
 * horizontally. Returns `null` when layout metrics are unavailable (e.g. JSDOM/happy-dom).
 */
export function useSlidingIndicator(
  containerRef: RefObject<HTMLElement | null>,
  activeKey: string,
  selector = '[aria-current="page"], [aria-selected="true"]',
): IndicatorRect | null {
  const [rect, setRect] = useState<IndicatorRect | null>(null);
  const hasMeasured = useRef(false);

  const measure = useCallback(
    (_key?: string, scrollActiveIntoView = false) => {
      const container = containerRef.current;
      if (!container) return;
      const active = container.querySelector<HTMLElement>(selector);
      if (!active || active.offsetWidth === 0) {
        setRect(null);
        return;
      }
      const containerRect = container.getBoundingClientRect();
      const activeRect = active.getBoundingClientRect();
      const left = activeRect.left - containerRect.left + container.scrollLeft;
      const width = activeRect.width;
      if (scrollActiveIntoView && container.scrollWidth > container.clientWidth + 1) {
        const target = left - (container.clientWidth - width) / 2;
        container.scrollLeft = Math.max(
          0,
          Math.min(target, container.scrollWidth - container.clientWidth),
        );
      }
      const animate = hasMeasured.current;
      hasMeasured.current = true;
      setRect((prev) =>
        prev && prev.left === left && prev.width === width && prev.animate === animate
          ? prev
          : { left, width, animate },
      );
    },
    [containerRef, selector],
  );

  useLayoutEffect(() => {
    measure(activeKey, true);
  }, [measure, activeKey]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver !== 'function') return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(container);
    for (const child of container.children) observer.observe(child);
    return () => observer.disconnect();
  }, [containerRef, measure]);

  return rect;
}

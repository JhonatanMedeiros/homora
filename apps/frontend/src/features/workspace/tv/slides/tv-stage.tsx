import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@homora/ui/lib/utils';
import { columnPages, fitScale, SCROLL_SPEED } from '../presentation/index';
import type { TvProfile } from '../profiles/index';

export type Measure = { pages: number; extra: number };

type Props = {
  children: ReactNode;
  overflow: TvProfile['overflow'];
  page: number;
  /** Scrolling runs for this long, and stops with the rotation. */
  seconds: number;
  running: boolean;
  onMeasure: (measure: Measure) => void;
};

const GAP = 24;

const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

type Layout = {
  mode: 'columns' | 'scroll' | 'fit';
  scale: number;
  distance: number;
  pages: number;
};
const columns = (pages: number): Layout => ({ mode: 'columns', scale: 1, distance: 0, pages });

/** How the content fits the space, reading the natural height the chosen behavior needs. */
function measureLayout(
  box: HTMLElement,
  content: HTMLElement,
  probe: HTMLElement,
  overflow: TvProfile['overflow'],
): Layout {
  const paged = () => columns(columnPages(content.scrollWidth, box.clientWidth, GAP));
  if (overflow === 'paginate' || (overflow === 'scroll' && reducedMotion())) return paged();
  const height = probe.scrollHeight;
  if (overflow === 'scroll') {
    const distance = Math.max(0, height - box.clientHeight);
    return { mode: 'scroll', scale: 1, distance, pages: 1 };
  }
  const scale = fitScale(height, box.clientHeight);
  return scale === null ? paged() : { mode: 'fit', scale, distance: 0, pages: 1 };
}

/**
 * One screen's content in the space there is: split into pages (the default), scrolled, or zoomed
 * out to fit while it stays readable. Pages are columns of the whole width, so nothing is cut: what
 * does not fit moves to the next one.
 */
export function TvStage({ children, overflow, page, seconds, running, onMeasure }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Layout>(columns(1));
  const report = useRef(onMeasure);

  useLayoutEffect(() => {
    report.current = onMeasure;
    const measure = () => {
      if (!box.current || !content.current || !probe.current) return;
      const next = measureLayout(box.current, content.current, probe.current, overflow);
      setLayout((now) =>
        now.mode === next.mode &&
        now.scale === next.scale &&
        now.distance === next.distance &&
        now.pages === next.pages
          ? now
          : next,
      );
      report.current({ pages: next.pages, extra: Math.ceil(next.distance / SCROLL_SPEED) });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(box.current!);
    observer.observe(probe.current!);
    return () => observer.disconnect();
  });

  return (
    <div ref={box} className="relative min-h-0 flex-1 overflow-hidden" data-overflow={layout.mode}>
      {/* The natural height, never seen or read aloud. */}
      {overflow !== 'paginate' && (
        <div ref={probe} inert aria-hidden="true" className="invisible absolute inset-x-0 top-0">
          {children}
        </div>
      )}
      {overflow === 'paginate' && <div ref={probe} />}
      <div
        ref={content}
        className={cn(layout.mode === 'columns' && 'h-full columns-[24rem] [column-fill:auto]')}
        style={
          layout.mode === 'columns'
            ? {
                columnGap: GAP,
                transform: `translateX(calc(${-page} * (100% + ${GAP}px)))`,
              }
            : layout.mode === 'fit'
              ? { zoom: layout.scale }
              : {
                  animation: layout.distance ? `tv-scroll ${seconds}s linear both` : undefined,
                  animationPlayState: running ? 'running' : 'paused',
                  ['--tv-scroll' as string]: `-${layout.distance}px`,
                }
        }
      >
        {children}
      </div>
    </div>
  );
}

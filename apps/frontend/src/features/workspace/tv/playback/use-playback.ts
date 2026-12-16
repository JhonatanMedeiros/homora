import { useState } from 'react';
import { settle, START, step, cycleSeconds, type Position } from './playback';
import type { Slide } from '../slides/index';
import { useCountdown } from './use-countdown';

/**
 * Rotation through the screens and their subpages. `held` stops it for as long as something else
 * needs the screen, leaving the person's own pause as it was.
 */
export function usePlayback(slides: Slide[], held: boolean) {
  const [position, setPosition] = useState<Position>(START);
  const [paused, setPaused] = useState(false);
  /** Subpages of each screen and the extra time scrolling needs, as measured on screen. */
  const [measures, setMeasures] = useState<Record<string, { pages: number; extra: number }>>({});
  const ids = slides.map((slide) => slide.id);
  const pagesOf = (id: string) => measures[id]?.pages ?? 1;
  const current = settle(position, ids, pagesOf);
  const slide = slides.find((item) => item.id === current.id) ?? null;
  const index = slide ? ids.indexOf(slide.id) : 0;
  const pages = slide ? pagesOf(slide.id) : 1;
  const extra = slide ? (measures[slide.id]?.extra ?? 0) : 0;
  // A single screen still turns when it has subpages, or something to scroll through again.
  const rotates = slides.length > 1 || pages > 1 || extra > 0;
  const seconds = slide ? slide.seconds + extra : 0;
  /** Counts the moves, so that coming back to the same place starts its time again. */
  const [turn, setTurn] = useState(0);
  const move = (delta: 1 | -1) => {
    setPosition((now) => step(now, ids, pagesOf, delta));
    setTurn((now) => now + 1);
  };
  const key = `${current.id}:${current.page}:${turn}`;
  const running = Boolean(slide) && rotates && !paused && !held;
  useCountdown(key, seconds * 1000, running, () => move(1));

  return {
    slide,
    index,
    page: current.page,
    pages,
    paused,
    running,
    rotates,
    key,
    turn,
    seconds,
    cycle: cycleSeconds(
      slides.map((item) => ({
        id: item.id,
        seconds: item.seconds + (measures[item.id]?.extra ?? 0),
      })),
      pagesOf,
    ),
    next: () => move(1),
    previous: () => move(-1),
    togglePause: () => setPaused((value) => !value),
    jump: (to: number) => {
      const id = ids[to];
      if (id) setPosition({ id, page: 0 });
    },
    measure: (id: string, next: { pages: number; extra: number }) =>
      setMeasures((now) =>
        now[id]?.pages === next.pages && now[id].extra === next.extra
          ? now
          : { ...now, [id]: next },
      ),
  };
}

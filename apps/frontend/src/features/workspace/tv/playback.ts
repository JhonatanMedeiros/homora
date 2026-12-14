/** Where the presentation is: a screen of the playlist and one of its subpages. */
export type Position = { id: string | null; page: number };
export type PagesOf = (id: string) => number;

export const START: Position = { id: null, page: 0 };

/**
 * The position as it can be shown now: a screen that is gone gives way to the first one, and a
 * subpage beyond what the screen has (after a resize) to its last one.
 */
export function settle(position: Position, ids: string[], pagesOf: PagesOf): Position {
  if (ids.length === 0) return START;
  if (position.id === null || !ids.includes(position.id)) return { id: ids[0]!, page: 0 };
  const last = Math.max(0, pagesOf(position.id) - 1);
  return position.page > last ? { id: position.id, page: last } : position;
}

/** One subpage forwards or backwards, wrapping around the playlist. */
export function step(position: Position, ids: string[], pagesOf: PagesOf, delta: 1 | -1): Position {
  const now = settle(position, ids, pagesOf);
  if (now.id === null) return now;
  const page = now.page + delta;
  if (page >= 0 && page < pagesOf(now.id)) return { id: now.id, page };
  const id = ids[(ids.indexOf(now.id) + delta + ids.length) % ids.length]!;
  return { id, page: delta === 1 ? 0 : pagesOf(id) - 1 };
}

/** Each subpage gets the screen's whole duration, so a longer screen lasts longer in the cycle. */
export const cycleSeconds = (slides: { id: string; seconds: number }[], pagesOf: PagesOf) =>
  slides.reduce((total, slide) => total + slide.seconds * pagesOf(slide.id), 0);

export const formatCycle = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;

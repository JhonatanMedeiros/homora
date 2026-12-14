/** Smallest zoom at which fitted content stays readable; below it the screen is paginated. */
export const FIT_FLOOR = 0.7;
/** Pixels per second of automatic scrolling: slow enough to read. */
export const SCROLL_SPEED = 40;

/** Columns that do not fit the width make further pages, each a whole width plus the gap away. */
export const columnPages = (scrollWidth: number, width: number, gap: number) =>
  width <= 0 ? 1 : Math.max(1, Math.ceil((scrollWidth + gap - 1) / (width + gap)));

/** The zoom that fits everything, or null when that would be unreadable. */
export function fitScale(height: number, available: number): number | null {
  if (height <= available || height <= 0) return 1;
  const scale = available / height;
  return scale >= FIT_FLOOR ? scale : null;
}

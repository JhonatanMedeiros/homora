import { useEffect } from 'react';

/** The window that the dashboard's own type size is made for. */
const BASE = { width: 1366, height: 768 };
const MAX_SCALE = 2.5;

export const presentationScale = (width: number, height: number) =>
  Math.min(MAX_SCALE, Math.max(1, Math.min(width / BASE.width, height / BASE.height)));

/**
 * Makes text and spacing readable from across the room on large screens, only while presenting:
 * the size of `rem` follows the window and goes back on exit. Nothing is saved.
 */
export function usePresentationScale() {
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const scale = presentationScale(window.innerWidth, window.innerHeight);
      root.style.fontSize = scale === 1 ? '' : `${scale * 100}%`;
    };
    apply();
    window.addEventListener('resize', apply);
    return () => {
      window.removeEventListener('resize', apply);
      root.style.fontSize = '';
    };
  }, []);
}

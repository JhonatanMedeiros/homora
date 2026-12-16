/** Which dashboard page is on screen, so it can be painted with the look of that page. */
import { useLayoutEffect } from 'react';

let scope: number | null = null;
const listeners = new Set<() => void>();

export const appearanceScope = () => scope;

export function subscribeAppearanceScope(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function setScope(next: number | null) {
  if (next === scope) return;
  scope = next;
  listeners.forEach((listener) => listener());
}

/**
 * While the caller is on screen, the document shows the look of `pageId`; settings and every other
 * screen keep the installation's. A layout effect repaints before the browser does, so the look of
 * the page being left never flashes.
 */
export function usePageAppearance(pageId: number | null) {
  useLayoutEffect(() => {
    setScope(pageId);
    return () => setScope(null);
  }, [pageId]);
}

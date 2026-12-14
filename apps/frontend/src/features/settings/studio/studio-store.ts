import { useSyncExternalStore } from 'react';

/**
 * Whether the Theme Studio is open. It lives outside the screens so that Settings and the command
 * palette open the same editor, which is only downloaded once someone does.
 */
let open = false;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function setThemeStudioOpen(next: boolean) {
  open = next;
  listeners.forEach((listener) => listener());
}

export const openThemeStudio = () => setThemeStudioOpen(true);

export const useThemeStudioOpen = () =>
  useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );

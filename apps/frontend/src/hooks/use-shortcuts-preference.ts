import { useCallback, useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from '@/lib/app-storage';

const KEY = 'homora-shortcuts';
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const read = (): boolean => readStorage(KEY) !== 'off';

/** Browser-local switch for the single-key shortcuts (WCAG 2.1.4). On by default. */
export function useShortcutsPreference(): [boolean, (value: boolean) => void] {
  const enabled = useSyncExternalStore(subscribe, read, () => true);
  const set = useCallback((value: boolean) => {
    writeStorage(KEY, value ? 'on' : 'off');
    listeners.forEach((listener) => listener());
  }, []);
  return [enabled, set];
}

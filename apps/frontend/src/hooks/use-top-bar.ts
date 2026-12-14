import { useCallback, useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from '@/lib/app-storage';

const KEY = 'homora-top-bar';
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const read = (): boolean => readStorage(KEY) === 'on';

/** Browser-local preference to display the top telemetry bar. Disabled by default. */
export function useTopBar(): [boolean, (value: boolean) => void] {
  const enabled = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((value: boolean) => {
    writeStorage(KEY, value ? 'on' : 'off');
    listeners.forEach((listener) => listener());
  }, []);
  return [enabled, set];
}

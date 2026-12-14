import { useCallback, useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from '@/lib/app-storage';

type InterfaceStyle = 'classic' | 'linear';
const STORAGE_KEY = 'homora-interface-style';
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const current = (): InterfaceStyle =>
  document.documentElement.dataset.interfaceStyle === 'linear' ? 'linear' : 'classic';

export function initInterfaceStyle() {
  document.documentElement.dataset.interfaceStyle =
    readStorage(STORAGE_KEY) === 'linear' ? 'linear' : 'classic';
  listeners.forEach((listener) => listener());
}

export function useInterfaceStyle() {
  const style = useSyncExternalStore(subscribe, current, () => 'classic' as InterfaceStyle);
  const setStyle = useCallback((next: InterfaceStyle) => {
    document.documentElement.dataset.interfaceStyle = next;
    writeStorage(STORAGE_KEY, next);
    listeners.forEach((listener) => listener());
  }, []);
  return { style, setStyle };
}

import { useCallback, useSyncExternalStore } from 'react';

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
  try {
    document.documentElement.dataset.interfaceStyle =
      localStorage.getItem(STORAGE_KEY) === 'linear' ? 'linear' : 'classic';
  } catch {
    document.documentElement.dataset.interfaceStyle = 'classic';
  }
}

export function useInterfaceStyle() {
  const style = useSyncExternalStore(subscribe, current, () => 'classic' as InterfaceStyle);
  const setStyle = useCallback((next: InterfaceStyle) => {
    document.documentElement.dataset.interfaceStyle = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // The choice remains active for this page session.
    }
    listeners.forEach((listener) => listener());
  }, []);
  return { style, setStyle };
}

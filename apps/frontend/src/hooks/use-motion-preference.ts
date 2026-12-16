import { useCallback, useSyncExternalStore } from 'react';
import { readStorage, writeStorage } from '@/lib/app-storage';

export type MotionPreference = 'system' | 'reduced';

const STORAGE_KEY = 'homora-motion';
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const current = (): MotionPreference =>
  document.documentElement.dataset.motion === 'reduced' ? 'reduced' : 'system';

function applyPreference(next: MotionPreference) {
  if (next === 'reduced') {
    document.documentElement.dataset.motion = 'reduced';
  } else {
    delete document.documentElement.dataset.motion;
  }
}

/** Applies the saved motion preference before initial rendering. */
export function initMotionPreference() {
  applyPreference(readStorage(STORAGE_KEY) === 'reduced' ? 'reduced' : 'system');
  listeners.forEach((listener) => listener());
}

/** True when either the OS or Homora's browser preference asks for reduced motion. */
export function prefersReducedMotion(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced') {
    return true;
  }
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function useMotionPreference() {
  const motion = useSyncExternalStore(subscribe, current, () => 'system' as MotionPreference);
  const setMotion = useCallback((next: MotionPreference) => {
    applyPreference(next);
    writeStorage(STORAGE_KEY, next);
    listeners.forEach((listener) => listener());
  }, []);
  return { motion, setMotion };
}

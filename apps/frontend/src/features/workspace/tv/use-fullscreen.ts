import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

const subscribe = (listener: () => void) => {
  document.addEventListener('fullscreenchange', listener);
  return () => document.removeEventListener('fullscreenchange', listener);
};
const isFullscreen = () => Boolean(document.fullscreenElement);

/**
 * Fullscreen on the person's action. A browser without it, or that refuses, keeps the windowed
 * presentation, which works the same.
 */
export function useFullscreen() {
  const active = useSyncExternalStore(subscribe, isFullscreen, () => false);
  const supported = typeof document.documentElement.requestFullscreen === 'function';
  const [refused, setRefused] = useState(false);
  const leave = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
  }, []);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) return leave();
    setRefused(false);
    document.documentElement.requestFullscreen?.().catch(() => setRefused(true));
  }, [leave]);
  // Leaving the presentation leaves fullscreen with it.
  useEffect(() => leave, [leave]);
  return { active, supported, refused, toggle, leave };
}

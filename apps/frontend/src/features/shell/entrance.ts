import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '@/hooks/use-motion-preference';
import { readStorage, removeStorage, writeStorage } from '@/lib/app-storage';

const KEY = 'homora-entered';

/** The frame settles, and later navigation goes back to the short panel motion. */
export const FRAME_MS = 500;
/** How long the summary windows take to light once they are on screen. */
export const WINDOWS_MS = 1300;
/** Drop the window mark if the summary never draws one, so it cannot linger. */
export const WINDOWS_CAP_MS = 8000;

/**
 * Decided once per sign-in. Cached so Strict Mode's extra render gets the same answer and does
 * not skip the entrance in development.
 */
let showing: boolean | undefined;

/** True when this sign-in should play the shell entrance. */
export function entranceThisVisit(): boolean {
  if (showing !== undefined) return showing;
  showing = !prefersReducedMotion() && readStorage(KEY, 'session') !== '1';
  return showing;
}

/** Remember the entrance as soon as it starts, so a refresh in this tab does not replay it. */
export function rememberEntrance(): void {
  if (showing) writeStorage(KEY, '1', 'session');
}

/** The sequence finished; later navigation keeps the short panel motion. */
export function finishEntrance(): void {
  showing = false;
}

/** A new sign-in in this tab may play again. */
export function clearEntrance(): void {
  showing = undefined;
  removeStorage(KEY, 'session');
}

/**
 * Plays the frame at once and keeps the window light until the summary skyline has finished, or
 * until the cap. The summary often arrives after the frame, so the windows cannot share its timer.
 */
export function useShellEntrance(): { frame: boolean; light: boolean } {
  const [play] = useState(entranceThisVisit);
  const [frame, setFrame] = useState(play);
  const [light, setLight] = useState(play);
  useEffect(() => {
    if (!play) return;
    rememberEntrance();
    const frameTimer = window.setTimeout(() => setFrame(false), FRAME_MS);
    let lightTimer = 0;
    const finishLight = () => {
      finishEntrance();
      setLight(false);
    };
    const cap = window.setTimeout(finishLight, WINDOWS_CAP_MS);
    const watch = () => {
      if (!document.querySelector('.skyline-lit')) return;
      observer.disconnect();
      window.clearTimeout(cap);
      window.clearTimeout(lightTimer);
      lightTimer = window.setTimeout(finishLight, WINDOWS_MS);
    };
    const observer = new MutationObserver(watch);
    observer.observe(document.body, { childList: true, subtree: true });
    watch();
    return () => {
      observer.disconnect();
      window.clearTimeout(frameTimer);
      window.clearTimeout(lightTimer);
      window.clearTimeout(cap);
    };
  }, [play]);
  return { frame, light };
}

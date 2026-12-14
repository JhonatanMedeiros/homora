import { pageIndexForKey, shouldIgnoreSingleKey } from '@/lib/keyboard-targets';

export type TvKeyAction =
  | { type: 'previous' }
  | { type: 'next' }
  | { type: 'togglePause' }
  | { type: 'fullscreen' }
  | { type: 'settings' }
  | { type: 'help' }
  | { type: 'escape' }
  | { type: 'jump'; index: number };

/** Keys a focused button or link uses itself. */
const ACTIVATES = 'button, a, [role="button"], [role="menuitem"], [role="switch"]';

/**
 * What a key press means while presenting, or null when it belongs to the browser, to a dialog or
 * to the focused control. Remotes send the arrows and media keys. With single-key shortcuts turned
 * off in the preferences, only the keys that do not type a character stay.
 */
export function tvKeyAction(event: KeyboardEvent, singleKeys: boolean): TvKeyAction | null {
  if (event.key === 'Escape') {
    // A dialog closes itself; only an Escape nobody took unwinds further.
    return shouldIgnoreSingleKey(event) ? null : { type: 'escape' };
  }
  if (shouldIgnoreSingleKey(event)) return null;
  switch (event.key) {
    case 'ArrowLeft':
    case 'MediaTrackPrevious':
      return { type: 'previous' };
    case 'ArrowRight':
    case 'MediaTrackNext':
      return { type: 'next' };
    case 'MediaPlayPause':
      return { type: 'togglePause' };
    case ' ':
      return event.target instanceof Element && event.target.closest(ACTIVATES)
        ? null
        : { type: 'togglePause' };
    default:
  }
  if (!singleKeys) return null;
  if (event.key === 'f' || event.key === 'F') return { type: 'fullscreen' };
  if (event.key === 's' || event.key === 'S') return { type: 'settings' };
  if (event.key === '?') return { type: 'help' };
  const index = pageIndexForKey(event.key);
  return index === null ? null : { type: 'jump', index };
}

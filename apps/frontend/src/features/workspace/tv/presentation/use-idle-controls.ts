import { useEffect, useState, type RefObject } from 'react';

export const IDLE_MS = 5000;
const ACTIVITY = ['pointermove', 'pointerdown', 'keydown', 'touchstart', 'focusin'] as const;

/** A control the keyboard is on stays on screen: hiding it would leave the user lost. */
const keyboardOn = (container: HTMLElement | null) =>
  Boolean(container?.contains(document.activeElement)) &&
  document.activeElement!.matches(':focus-visible');

/**
 * Whether the controls and the cursor are showing: any pointer, touch or key brings them back,
 * and five quiet seconds put them away without moving focus.
 */
export function useIdleControls(controls: RefObject<HTMLElement | null>) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    let timer: number | undefined;
    const hide = () => {
      if (keyboardOn(controls.current)) timer = window.setTimeout(hide, IDLE_MS);
      else setVisible(false);
    };
    const show = () => {
      setVisible(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(hide, IDLE_MS);
    };
    show();
    for (const type of ACTIVITY) window.addEventListener(type, show, { passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const type of ACTIVITY) window.removeEventListener(type, show);
    };
  }, [controls]);
  return visible;
}

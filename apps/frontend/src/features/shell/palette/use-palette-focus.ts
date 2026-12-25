import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/** Where the keyboard goes when the palette closes. */
export function usePaletteFocus(open: boolean, chosenRef: RefObject<boolean>) {
  // Where the keyboard was and the address when the palette opened, read before the dialog moves focus into it.
  const openerRef = useRef<HTMLElement | null>(null);
  const openedAt = useRef('');
  useLayoutEffect(() => {
    if (!open) return;
    chosenRef.current = false;
    openedAt.current = window.location.href;
    const active = document.activeElement;
    openerRef.current = active instanceof HTMLElement && active !== document.body ? active : null;
  }, [open, chosenRef]);
  /**
   * Focus goes back to where it was unless something took it already (a card, a dialog) or the
   * result moved to another screen, whose content is the fallback.
   */
  const settleFocus = () => {
    const active = document.activeElement;
    if (active && active !== document.body) return;
    if (window.location.href === openedAt.current && openerRef.current?.isConnected) {
      openerRef.current.focus();
      return;
    }
    if (chosenRef.current) document.querySelector<HTMLElement>('#content')?.focus();
  };
  // The dialog reports its closing after this component may be gone (a screen change, a test):
  // a late answer must not move focus on a page that has nothing to do with it any more.
  const mounted = useRef(true);
  const frame = useRef(0);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancelAnimationFrame(frame.current);
    };
  }, []);
  const restoreFocus = (event: Event) => {
    event.preventDefault();
    if (!mounted.current) return;
    // A chosen result may still be rendering its destination, so give it a frame.
    if (chosenRef.current) {
      frame.current = requestAnimationFrame(() => {
        if (mounted.current) settleFocus();
      });
    } else settleFocus();
  };
  return restoreFocus;
}

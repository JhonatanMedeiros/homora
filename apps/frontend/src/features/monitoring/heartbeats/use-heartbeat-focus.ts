import { useRef } from 'react';

/** State-controlled dialogs have no Radix trigger, so remember the actual opener explicitly. */
export function useHeartbeatFocus() {
  const opener = useRef<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement | null>(null);
  const remember = () => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  };
  const restore = (event: Event) => {
    event.preventDefault();
    // A successful save or rotation can immediately open the token dialog.
    if (
      document.querySelector(
        '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
      )
    )
      return;
    const target = opener.current?.isConnected ? opener.current : addButton.current;
    target?.focus();
  };
  return { addButton, remember, restore };
}

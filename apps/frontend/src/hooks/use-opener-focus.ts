import { useState } from 'react';

/** A menu item is gone once its menu closes, so the focus belongs to the menu's button. */
function openerOf(element: Element | null) {
  const menu = element?.closest('[role="menu"]')?.getAttribute('aria-labelledby');
  return (menu && document.getElementById(menu)) || element;
}

/**
 * For a dialog opened by state, without a Radix trigger: returns the `onCloseAutoFocus` that sends
 * the focus back to whatever had it when the dialog opened.
 */
export function useOpenerFocus(open: boolean) {
  const [seen, setSeen] = useState<{ open: boolean; opener: Element | null }>({
    open: false,
    opener: null,
  });
  // Read during render: a field that takes the focus itself does so before any effect runs.
  if (seen.open !== open)
    setSeen({ open, opener: open ? openerOf(document.activeElement) : seen.opener });
  return (event: Event) => {
    const { opener } = seen;
    if (!(opener instanceof HTMLElement) || !opener.isConnected) return;
    event.preventDefault();
    opener.focus();
  };
}

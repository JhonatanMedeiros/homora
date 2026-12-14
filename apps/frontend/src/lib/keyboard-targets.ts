/** Where keystrokes belong to what is focused or open, not to page shortcuts. */
const TYPING =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"]';
const OVERLAY = '[role="dialog"], [role="alertdialog"], [role="menu"], [aria-modal="true"]';

/** True when a single-key shortcut must not fire for this event. */
export function shouldIgnoreSingleKey(event: KeyboardEvent): boolean {
  if (event.defaultPrevented || event.isComposing || event.repeat) return true;
  if (event.ctrlKey || event.metaKey || event.altKey) return true;
  const target = event.target instanceof Element ? event.target : null;
  if (target?.closest(TYPING)) return true;
  // Any open dialog, sheet, menu or the palette: its own keys win, wherever the focus is.
  return Boolean(document.querySelector(OVERLAY));
}

/** The page index (0 based) a digit key switches to, or null for any other key. */
export const pageIndexForKey = (key: string): number | null =>
  /^[1-9]$/.test(key) ? Number(key) - 1 : null;

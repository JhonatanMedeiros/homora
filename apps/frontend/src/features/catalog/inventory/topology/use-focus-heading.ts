import { useEffect, useRef } from 'react';

export const HEADING_ID = 'topology-heading';

/**
 * A change that removes the button that asked for it leaves the keyboard nowhere, so the view's
 * heading takes the focus. Wrap the write in what this returns.
 */
export function useFocusHeadingWhenGone() {
  const changed = useRef(false);
  useEffect(
    () => () => {
      // After the closing dialog has had its turn with the focus.
      if (changed.current) setTimeout(() => document.getElementById(HEADING_ID)?.focus());
    },
    [],
  );
  return async (run: () => Promise<unknown>) => {
    await run();
    changed.current = true;
  };
}

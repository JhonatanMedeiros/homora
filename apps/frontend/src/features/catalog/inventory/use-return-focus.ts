import { useRef } from 'react';

/** Sends the focus back to the button that opened a dialog. */
export function useReturnFocus() {
  const ref = useRef<HTMLButtonElement>(null);
  return {
    ref,
    restore: (event: Event) => {
      event.preventDefault();
      ref.current?.focus();
    },
  };
}

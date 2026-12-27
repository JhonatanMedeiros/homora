import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Text typed into a field of the plan and taken when the field is left or Enter is pressed. The
 * screen can also go without either: closing the tab asks first, and leaving through the history
 * takes the text on the way out, so that the usual question about unsaved changes is asked.
 */
export function useTypedValue(shown: string, take: (text: string) => void) {
  const [typed, setTyped] = useState<string | null>(null);
  // Read on the way out, where the last render may be behind what was typed or already taken.
  const pending = useRef<string | null>(null);
  const commit = () => {
    const text = pending.current;
    pending.current = null;
    setTyped(null);
    if (text !== null) take(text);
  };
  const leave = useRef(commit);
  useLayoutEffect(() => {
    leave.current = commit;
  });
  // A layout effect: it runs before the shell looks at what is unsaved after a navigation.
  useLayoutEffect(() => () => leave.current(), []);

  const waiting = typed !== null && typed !== shown;
  useEffect(() => {
    if (!waiting) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [waiting]);

  return {
    value: typed ?? shown,
    type: (text: string) => {
      pending.current = text;
      setTyped(text);
    },
    commit,
  };
}

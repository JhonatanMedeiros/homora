import { useEffect, useEffectEvent } from 'react';
import { useSearchParam } from './use-search-param';

/**
 * The record a link asked this screen to show (`?item=`), handed over once the list has loaded.
 * It is taken out of the address, so asking for the same record again works.
 */
export function useLinkedItem(ready: boolean, show: (id: string) => void) {
  const [item, setItem] = useSearchParam('item');
  const take = useEffectEvent((value: string) => {
    setItem(null);
    show(value);
  });
  useEffect(() => {
    if (ready && item !== null) take(item);
  }, [ready, item]);
}

/** For a record without a details view: brings its row into view and leaves the keyboard on it. */
export function focusLinkedRow(selector: string) {
  const row = document.querySelector<HTMLElement>(selector);
  row?.focus();
  row?.scrollIntoView?.({ block: 'center' });
}

export const LINKED_ROW = 'outline-none focus:ring-2 focus:ring-ring focus:ring-inset';

import { useSearchParams } from 'react-router';
import { DEVICE_LINK_TYPES, DEVICE_STATES } from '@homora/shared';

export const QUICK = ['all', 'online', 'wifi', 'wired', 'attention'] as const;
export type Quick = (typeof QUICK)[number];

type Name = 'q' | 'state' | 'link' | 'source' | 'page';

/** What each quick filter puts in the address; choosing one clears the others. */
const QUICK_PARAMS: Record<Quick, readonly (readonly [string, string])[]> = {
  all: [],
  online: [['state', 'online']],
  wifi: [['link', 'wifi']],
  wired: [['link', 'wired']],
  attention: [['attention', '1']],
};

export function useDeviceFilters() {
  const [params, setParams] = useSearchParams();
  const read = (name: Name | 'attention') => params.get(name) || undefined;
  const query = {
    q: read('q'),
    state: DEVICE_STATES.find((value) => value === read('state')),
    link: DEVICE_LINK_TYPES.find((value) => value === read('link')),
    source: read('source')?.match(/^(?:manual|\d{1,12})$/u)?.[0],
    attention: read('attention') === '1' ? ('1' as const) : undefined,
    page: Math.max(1, Number(read('page')) || 1),
  };
  const chosen = (['state', 'link', 'attention'] as const).flatMap((name) =>
    query[name] ? [`${name}=${query[name]}`] : [],
  );
  const update = (change: (next: URLSearchParams) => void) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        change(next);
        return next;
      },
      { replace: true },
    );
  return {
    query,
    /** The quick filter that says exactly what is filtered, if one does. */
    quick: (Object.keys(QUICK_PARAMS) as Quick[]).find(
      (name) =>
        QUICK_PARAMS[name].map(([key, value]) => `${key}=${value}`).join() === chosen.join(),
    ),
    set: (name: Name, value: string) =>
      update((next) => {
        if (value) next.set(name, value);
        else next.delete(name);
        if (name !== 'page') next.delete('page');
      }),
    setQuick: (quick: Quick) =>
      update((next) => {
        for (const name of ['state', 'link', 'attention', 'page']) next.delete(name);
        for (const [name, value] of QUICK_PARAMS[quick]) next.set(name, value);
      }),
    clear: () => setParams({}, { replace: true }),
  };
}

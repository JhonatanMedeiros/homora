import { useSearchParams } from 'react-router';
import { DEVICE_LINK_TYPES, DEVICE_STATES } from '@homora/shared';

type Name = 'q' | 'state' | 'link' | 'source' | 'page';

export function useDeviceFilters() {
  const [params, setParams] = useSearchParams();
  const read = (name: Name) => params.get(name) || undefined;
  return {
    query: {
      q: read('q'),
      state: DEVICE_STATES.find((value) => value === read('state')),
      link: DEVICE_LINK_TYPES.find((value) => value === read('link')),
      source: read('source')?.match(/^(?:manual|\d{1,12})$/u)?.[0],
      page: Math.max(1, Number(read('page')) || 1),
    },
    set: (name: Name, value: string) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(name, value);
          else next.delete(name);
          if (name !== 'page') next.delete('page');
          return next;
        },
        { replace: true },
      ),
    clear: () => setParams({}, { replace: true }),
  };
}

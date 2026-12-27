import { useSearchParams } from 'react-router';
import { TOPOLOGY_VIEWS } from '@homora/shared';

export const DISPLAYS = ['diagram', 'list'] as const;

/** The view and the search live in the address, so a view can be linked and survives a reload. */
export function useTopologyFilters() {
  const [params, setParams] = useSearchParams();
  const view = TOPOLOGY_VIEWS.find((item) => item === params.get('view')) ?? 'physical';
  const display = DISPLAYS.find((item) => item === params.get('as')) ?? 'diagram';
  return {
    view,
    display,
    search: params.get('q') ?? '',
    set: (name: 'view' | 'as' | 'q', value: string) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          if (value) next.set(name, value);
          else next.delete(name);
          return next;
        },
        { replace: true },
      ),
  };
}
export type TopologyFilters = ReturnType<typeof useTopologyFilters>;

import { useSearchParams } from 'react-router';
import { FILTERS, type FilterName, type Filters } from './filter-names';

/** The filters live in the address, so a list can be linked and survives a reload. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const filters: Filters = {};
  for (const name of FILTERS) {
    const value = params.get(name);
    if (value) filters[name] = value;
  }
  const write = (change: (next: URLSearchParams) => void) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        change(next);
        return next;
      },
      { replace: true },
    );
  return {
    filters,
    page: Math.max(1, Number(params.get('page')) || 1),
    set: (name: FilterName, value: string) =>
      write((next) => {
        if (value) next.set(name, value);
        else next.delete(name);
        next.delete('page');
      }),
    setPage: (page: number) => write((next) => next.set('page', String(page))),
    clear: () => write((next) => [...FILTERS, 'page'].forEach((name) => next.delete(name))),
  };
}

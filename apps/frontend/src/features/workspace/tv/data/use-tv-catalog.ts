import { groups, pages, pageWidgets, probes, services } from '@homora/contracts';
import { useApiQuery } from '@/lib/server-state';
import type { Catalog } from '../profiles/index';

/** Names and ids of what exists, to choose from. Null while it is being read. */
export function useTvCatalog(): Catalog | null {
  const cards = useApiQuery(services.list);
  const sections = useApiQuery(groups.list);
  const tabs = useApiQuery(pages.list);
  const standalone = useApiQuery(probes.list);
  const widgets = useApiQuery(pageWidgets.list);
  if (!cards.data || !sections.data || !tabs.data) return null;
  return {
    page: tabs.data.map(({ id, name }) => ({ id, name })),
    group: sections.data.map(({ id, name }) => ({ id, name })),
    monitor: [...cards.data, ...(standalone.data ?? [])].map(({ id, name }) => ({ id, name })),
    widget: (widgets.data ?? []).map(({ id, name, type }) => ({ id, name: name || type })),
  };
}

import { useRef, useState } from 'react';
import {
  alertControls,
  groups,
  maintenance,
  monitoring,
  pages,
  pageWidgets,
  probes,
  services,
} from '@homora/contracts';
import { fetchApi } from '@/lib/server-state';
import { usePolling } from '@/hooks/use-polling';
import type { TvSource } from './source';

export const REFRESH_MS = 30_000;

const settled = <T>(result: PromiseSettledResult<T>): T | null =>
  result.status === 'fulfilled' ? result.value : null;

const incidentsIn = (state: 'open' | 'acknowledged') =>
  fetchApi(alertControls.incidents, { query: { state, limit: 100 } });

/** Open incidents include the acknowledged ones: someone having seen one does not end it. */
async function readIncidents() {
  const [open, seen] = await Promise.all([incidentsIn('open'), incidentsIn('acknowledged')]);
  // One incident can change state between the two reads.
  return [...new Map([...open.items, ...seen.items].map((item) => [item.id, item])).values()];
}

/**
 * Everything the screens draw from, read together through the cache. Only reads: a presentation
 * starts no check and changes nothing. A read without services and their status counts as failed,
 * and what was read before stays.
 */
async function readSource(previous: TvSource | null): Promise<TvSource> {
  const core = Promise.all([
    fetchApi(services.list),
    fetchApi(groups.list),
    fetchApi(pages.list),
    fetchApi(services.status),
  ]);
  const extras = Promise.allSettled([
    fetchApi(monitoring.statusOverview),
    fetchApi(probes.list),
    fetchApi(maintenance.list),
    readIncidents(),
    fetchApi(pageWidgets.list),
  ]);
  const [[cards, sections, tabs, statuses], [overview, standalone, windows, incidents, widgets]] =
    await Promise.all([core, extras]);
  return {
    services: cards,
    groups: sections,
    pages: tabs,
    statuses,
    overview: settled(overview) ?? previous?.overview ?? null,
    probes: settled(standalone) ?? previous?.probes ?? null,
    maintenance: settled(windows)?.windows ?? previous?.maintenance ?? null,
    incidents: settled(incidents) ?? previous?.incidents ?? null,
    widgets: settled(widgets) ?? previous?.widgets ?? null,
  };
}

export function useTvData() {
  const [state, setState] = useState<{
    source: TvSource | null;
    updatedAt: number | null;
    failed: boolean;
  }>({ source: null, updatedAt: null, failed: false });
  const last = useRef<TvSource | null>(null);
  usePolling(async (signal) => {
    try {
      const source = await readSource(last.current);
      if (signal.aborted) return;
      last.current = source;
      setState({ source, updatedAt: Date.now(), failed: false });
    } catch {
      if (!signal.aborted) setState((now) => ({ ...now, failed: true }));
    }
  }, REFRESH_MS);
  return state;
}

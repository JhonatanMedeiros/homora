import { useEffect, useRef, useState } from 'react';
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
import { keepReading } from '../refresh';
import type { TvSource } from '../source';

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

/** How long "the connection is back" stays up. */
const RECOVERED_MS = 10_000;

type State = {
  source: TvSource | null;
  updatedAt: number | null;
  failed: boolean;
  /** When reading started working again after failing. */
  recoveredAt: number | null;
};

export function useTvData() {
  const [state, setState] = useState<State>({
    source: null,
    updatedAt: null,
    failed: false,
    recoveredAt: null,
  });
  const last = useRef<TvSource | null>(null);
  useEffect(
    () =>
      keepReading({
        read: () => readSource(last.current),
        done: (source) => {
          last.current = source;
          setState((now) => ({
            source,
            updatedAt: Date.now(),
            failed: false,
            recoveredAt: now.failed && now.source ? Date.now() : now.recoveredAt,
          }));
        },
        failed: () => setState((now) => ({ ...now, failed: true })),
      }),
    [],
  );
  useEffect(() => {
    if (state.recoveredAt === null) return;
    const timer = window.setTimeout(
      () => setState((now) => ({ ...now, recoveredAt: null })),
      RECOVERED_MS,
    );
    return () => window.clearTimeout(timer);
  }, [state.recoveredAt]);
  return state;
}

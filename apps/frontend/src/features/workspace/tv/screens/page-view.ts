import type { TvState, TvView } from '../profiles/index';

/** The part of the view that belongs to one page. */
export function ofPage(view: TvView, pageId: number): TvView {
  const monitors = view.monitors.filter((monitor) => monitor.pageId === pageId);
  const ids = new Set(monitors.map((monitor) => monitor.id));
  const counts: Record<TvState, number> = {
    down: 0,
    degraded: 0,
    ok: 0,
    maintenance: 0,
    unknown: 0,
  };
  for (const monitor of monitors) counts[monitor.state]++;
  return {
    ...view,
    monitors,
    counts,
    incidents: view.incidents?.filter((incident) => ids.has(incident.monitorId)) ?? null,
    maintenance: view.maintenance?.filter((window) => ids.has(window.monitorId)) ?? null,
  };
}

import { monitoringState, type MonitoringState } from '@homora/widgets';
import { estimateBlockedIds } from '@/features/catalog/blocked-services';
import type { Service, StatusOverview } from '@homora/shared';
import { bareAddress, looksLikeAddress } from '../addresses';
import type { DetailId, Ref, TvPrivacy } from './profile';
import type { TvSource } from '../source';

export type TvState = Exclude<MonitoringState, 'blocked'>;

/**
 * A monitor as a screen may show it. What the profile hides is not in here at all, so it cannot
 * reach the page, its accessible names or a transition.
 */
export type TvMonitor = {
  id: number;
  kind: 'service' | 'probe';
  /** Null when the profile shows no names. */
  name: string | null;
  group: string | null;
  groupId: number | null;
  pageId: number | null;
  state: TvState;
  latencyMs: number | null;
  pinned: boolean;
  /** Why it fails, in the monitor's words; only when technical errors were asked for. */
  error: { reason: string; httpStatus: number | null } | null;
  address: string | null;
  description: string | null;
};

export type TvIncident = {
  id: number;
  monitorId: number;
  /** Null when the profile shows no names. */
  name: string | null;
  origin: 'automatic' | 'manual';
  startedAt: number;
};

export type TvWindow = {
  id: number;
  monitorId: number;
  name: string | null;
  startsAt: number;
  endsAt: number;
  note: string | null;
};

export type TvView = {
  monitors: TvMonitor[];
  pages: { id: number; name: string }[];
  /** Group names in order, for the services that are shown. */
  groups: string[];
  incidents: TvIncident[] | null;
  maintenance: TvWindow[] | null;
  counts: Record<TvState, number>;
  /** Figures of the whole installation; null when the profile leaves something out of it. */
  stats: Pick<StatusOverview, 'sla' | 'incidents7d' | 'mttrMs'> | null;
};

/** Words for a name the profile cannot show as it is, numbered so two stay apart. */
export type Generic = { service: (n: number) => string; group: (n: number) => string };

/** A detail is shown only by a Technical profile that asked for it. */
export const allows = (privacy: TvPrivacy, detail: DetailId) =>
  privacy.mode === 'technical' && privacy.details.includes(detail);

export const namesShown = (privacy: TvPrivacy) => privacy.mode !== 'discreet' || privacy.showNames;

/** A reference with an id names that thing; one without (imported, unmatched) matches by name. */
export const matches = (ref: Ref, id: number, name: string) =>
  ref.id > 0 ? ref.id === id : ref.name === name;

function createNamer(privacy: TvPrivacy, generic: Generic) {
  const shown = namesShown(privacy);
  const masked = { service: 0, group: 0 };
  const technical = allows(privacy, 'addresses');
  return (kind: 'service' | 'group', id: number, name: string): string | null => {
    if (!shown) return null;
    const alias =
      kind === 'service'
        ? privacy.aliases.find((item) => matches(item, id, name))?.alias
        : undefined;
    if (alias) return alias;
    if (!technical && looksLikeAddress(name)) return generic[kind](++masked[kind]);
    return name;
  };
}

/** Which pages and monitors the profile leaves out, decided once for every screen. */
export function exclusions(source: TvSource, privacy: TvPrivacy) {
  const pageAllowed = (id: number) =>
    privacy.pages === null ||
    privacy.pages.some((ref) =>
      matches(ref, id, source.pages.find((page) => page.id === id)?.name ?? ''),
    );
  const pageOf = (category: string) =>
    source.groups.find((group) => group.name === category)?.pageId ?? source.pages[0]?.id ?? null;
  const groupExcluded = (category: string) => {
    const id = source.groups.find((group) => group.name === category)?.id ?? 0;
    // A renamed group is still excluded by its id, and a recreated one by its name.
    return privacy.excludedGroups.some(
      (ref) => (ref.id > 0 && ref.id === id) || ref.name === category,
    );
  };
  const monitorExcluded = (id: number, name: string) =>
    privacy.excludedMonitors.some((ref) => ref.id === id || (ref.id === 0 && ref.name === name));
  const serviceExcluded = (service: Service) => {
    const page = pageOf(service.category);
    return (
      monitorExcluded(service.id, service.name) ||
      groupExcluded(service.category) ||
      (page !== null && !pageAllowed(page))
    );
  };
  return { pageAllowed, pageOf, monitorExcluded, serviceExcluded };
}

function stateOf(source: TvSource, id: number, blocked: boolean, now: number): TvState {
  if (source.maintenance?.some((w) => w.serviceId === id && w.startsAt <= now && w.endsAt > now))
    return 'maintenance';
  const status = source.statuses[id];
  const state = monitoringState({
    status: status?.status,
    reason: status?.reason,
    latencyMs: status?.latencyMs,
    degradedLatencyMs: source.overview?.settings[id]?.degradedLatencyMs,
    blocked,
    measurementReason: source.overview?.measurement?.reason,
  });
  return state === 'blocked' ? 'unknown' : state;
}

/** The only door from what the server said to what a screen draws. */
export function projectView(
  source: TvSource,
  privacy: TvPrivacy,
  generic: Generic,
  now: number,
): TvView {
  const rules = exclusions(source, privacy);
  const nameOf = createNamer(privacy, generic);
  const observed = (id: number, blocked: boolean) => {
    const status = source.statuses[id];
    return {
      state: stateOf(source, id, blocked, now),
      latencyMs: status?.latencyMs ?? null,
      error:
        status?.reason === 'connectivity-lost'
          ? { reason: status.reason, httpStatus: null }
          : allows(privacy, 'errors') && status?.status === 'unavailable' && status.reason
            ? { reason: status.reason, httpStatus: status.httpStatus ?? null }
            : null,
    };
  };

  const groupNames = new Map<string, string | null>();
  const groupName = (category: string) => {
    if (!groupNames.has(category)) {
      const id = source.groups.find((group) => group.name === category)?.id ?? 0;
      groupNames.set(category, nameOf('group', id, category));
    }
    return groupNames.get(category)!;
  };

  const groupOrder = new Map(source.groups.map((group) => [group.name, group.position]));
  const listed = [...source.services].sort(
    (a, b) =>
      (groupOrder.get(a.category) ?? 9999) - (groupOrder.get(b.category) ?? 9999) ||
      a.category.localeCompare(b.category) ||
      (a.position ?? 0) - (b.position ?? 0) ||
      a.name.localeCompare(b.name),
  );
  const monitors: TvMonitor[] = listed
    .filter((service) => !rules.serviceExcluded(service))
    .map((service) => {
      const blocked = estimateBlockedIds([service], source.statuses).has(service.id);
      const { state, latencyMs, error } = observed(service.id, blocked);
      return {
        id: service.id,
        kind: 'service',
        name: nameOf('service', service.id, service.name),
        group: groupName(service.category),
        groupId: source.groups.find((group) => group.name === service.category)?.id ?? null,
        pageId: rules.pageOf(service.category),
        pinned: service.pinned === true,
        address: allows(privacy, 'addresses') ? bareAddress(service.url) || null : null,
        description: allows(privacy, 'descriptions') ? service.description || null : null,
        state,
        latencyMs,
        error,
      };
    });
  for (const probe of source.probes ?? []) {
    if (rules.monitorExcluded(probe.id, probe.name)) continue;
    monitors.push({
      id: probe.id,
      kind: 'probe',
      name: nameOf('service', probe.id, probe.name),
      group: null,
      groupId: null,
      pageId: null,
      pinned: false,
      address: allows(privacy, 'addresses') ? probe.address || null : null,
      description: null,
      ...observed(probe.id, false),
    });
  }

  const shown = new Map(monitors.map((monitor) => [monitor.id, monitor]));
  const known = new Set([
    ...source.services.map((service) => service.id),
    ...(source.probes ?? []).map((probe) => probe.id),
  ]);
  // Monitors that are neither a card nor a probe (heartbeats) cannot be matched against exclusions.
  const restricted =
    privacy.pages !== null ||
    privacy.excludedGroups.length > 0 ||
    privacy.excludedMonitors.length > 0;
  const incidents =
    source.incidents?.flatMap((incident): TvIncident[] => {
      const monitor = shown.get(incident.monitorId);
      if (!monitor && known.has(incident.monitorId)) return [];
      if (!monitor && rules.monitorExcluded(incident.monitorId, incident.monitorName)) return [];
      const name = monitor
        ? monitor.name
        : restricted
          ? namesShown(privacy)
            ? generic.service(0)
            : null
          : nameOf('service', incident.monitorId, incident.monitorName);
      return [
        {
          id: incident.id,
          monitorId: incident.monitorId,
          name,
          origin: incident.origin,
          startedAt: incident.startedAt,
        },
      ];
    }) ?? null;

  const maintenance =
    source.maintenance
      ?.filter((window) => window.endsAt > now && shown.has(window.serviceId))
      .sort((a, b) => a.startsAt - b.startsAt)
      .map((window) => ({
        id: window.id,
        monitorId: window.serviceId,
        name: shown.get(window.serviceId)!.name,
        startsAt: window.startsAt,
        endsAt: window.endsAt,
        note: allows(privacy, 'notes') ? window.note || null : null,
      })) ?? null;

  const counts: Record<TvState, number> = {
    down: 0,
    degraded: 0,
    ok: 0,
    maintenance: 0,
    unknown: 0,
  };
  for (const monitor of monitors) counts[monitor.state]++;

  return {
    monitors,
    pages: source.pages
      .filter((page) => rules.pageAllowed(page.id))
      .map((page) => ({
        id: page.id,
        name: nameOf('group', page.id, page.name) ?? '',
      })),
    groups: [...new Set(monitors.flatMap((monitor) => (monitor.group ? [monitor.group] : [])))],
    incidents,
    maintenance,
    counts,
    // They count every monitor, so they would tell about the excluded ones.
    stats: restricted ? null : source.overview,
  };
}

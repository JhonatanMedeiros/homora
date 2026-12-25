import {
  DEVICE_FEATURES,
  DEVICE_STATUS_MAX_BYTES,
  isOpenableUrl,
  type Availability,
  type DeviceServiceStatus,
  type DeviceHeartbeat,
  type DeviceStatus,
  type DeviceCapacity,
  type DeviceNetwork,
} from '@homora/device-contract';
import {
  isDegraded,
  type MonitorSettings,
  type ServiceStatus,
  uploadedIconId,
} from '@homora/shared';

const ORDER: Record<Availability, number> = { unavailable: 0, unknown: 1, available: 2 };
const ICON_MAX = 2048;

/** The parts of a card a device may learn about. Nothing about how it is checked. */
type Card = {
  id: number;
  name: string;
  category: string;
  position: number;
  icon?: string;
  url: string;
  links: readonly { name: string; url: string; type: { name: string } | null }[];
};

export type DeviceStatusSources = {
  heartbeats?: { items: DeviceHeartbeat[]; truncated: boolean };
  /** Whether any source of hosts or containers is set up. */
  hosts: boolean;
  capacity?: DeviceCapacity;
  network?: DeviceNetwork;
  services: readonly Card[];
  groups: readonly { id: number; name: string; position: number; pageId: number | null }[];
  /** In the order of the web. */
  pages: readonly { id: number }[];
  states: Record<number, ServiceStatus>;
  incidents: Record<number, { startedAt: string | number }>;
  settings: ReadonlyMap<number, Pick<MonitorSettings, 'degradedLatencyMs'>>;
  /**
   * Degraded flags already decided by the monitor read model. When a card is missing from the map,
   * the limit in `settings` is applied here, which is what the contract fixture still does.
   */
  degraded?: ReadonlyMap<number, boolean>;
  pins: { ids: ReadonlySet<number>; order: readonly number[] };
};

/** An address as a device may receive it: a web address, with any user and password removed. */
export function deviceAddress(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  url.username = '';
  url.password = '';
  return isOpenableUrl(url.href) ? url.href : null;
}

/** Devices cannot fetch the icon library, so they fall back to the initial for uploaded icons. */
const deviceIcon = (icon = '') => {
  if (icon.length > ICON_MAX || uploadedIconId(icon) !== null) return '';
  return icon.includes('://') ? (deviceAddress(icon) ?? '') : icon;
};

/** Left out in this order when the answer is too large for the watch. */
const OPTIONAL: Partial<DeviceServiceStatus>[] = [{ links: [] }, { icon: '' }, { url: null }];

function withinLimit(status: DeviceStatus): DeviceStatus {
  const result: DeviceStatus = {
    ...status,
    services: status.services.map((service) => ({ ...service })),
  };
  for (const without of OPTIONAL) {
    if (Buffer.byteLength(JSON.stringify(result)) <= DEVICE_STATUS_MAX_BYTES) break;
    for (const service of result.services) Object.assign(service, without);
  }
  if (
    Buffer.byteLength(JSON.stringify(result)) > DEVICE_STATUS_MAX_BYTES &&
    result.heartbeats?.length
  )
    Object.assign(result, { heartbeats: [], heartbeatsTruncated: true });
  // Still too large: keep the start of the list, which is the services in trouble, and say so. The
  // summary keeps counting every service, so a device never presents a partial list as complete.
  // Measured with the mark it will carry, which is what makes the final answer fit.
  const bytes = (count: number) =>
    Buffer.byteLength(
      JSON.stringify({
        ...result,
        services: result.services.slice(0, count),
        servicesTruncated: true,
      }),
    );
  if (Buffer.byteLength(JSON.stringify(result)) > DEVICE_STATUS_MAX_BYTES) {
    let fits = 0;
    let over = result.services.length;
    while (over - fits > 1) {
      const middle = Math.floor((fits + over) / 2);
      if (bytes(middle) <= DEVICE_STATUS_MAX_BYTES) fits = middle;
      else over = middle;
    }
    result.services = result.services.slice(0, fits);
    result.servicesTruncated = true;
  }
  return result;
}

/**
 * The status a device may read: names, state, how the web arranges the cards and the addresses to
 * open them. Check addresses, check settings and failure details stay on the server.
 */
export function deviceStatus(sources: DeviceStatusSources, now: number = Date.now()): DeviceStatus {
  const { services, states, incidents, settings, pins } = sources;
  const pageRank = new Map(sources.pages.map((page, index) => [page.id, index]));
  const pinRank = new Map(pins.order.map((id, index) => [id, index]));
  const rank = (pageId: number | null) => (pageId === null ? 0 : (pageRank.get(pageId) ?? 0));
  const used = new Set(services.map((service) => service.category));
  const groups = sources.groups
    .filter((group) => used.has(group.name))
    // `filter` returned a new array, so sorting it in place changes nothing else.
    .sort((a, b) => rank(a.pageId) - rank(b.pageId) || a.position - b.position);
  const groupIds = new Map(groups.map((group) => [group.name, group.id]));

  const rows = services
    .map((service): DeviceServiceStatus => {
      const state = states[service.id];
      const status = state?.status ?? 'unknown';
      const incident = status === 'unavailable' ? incidents[service.id] : undefined;
      return {
        id: service.id,
        name: service.name,
        status,
        maintenance: state?.reason === 'maintenance',
        lastCheckedAt: state?.lastAttempt ?? null,
        downSince: incident ? new Date(incident.startedAt).toISOString() : null,
        latencyMs: status === 'available' ? (state?.latencyMs ?? null) : null,
        degraded:
          sources.degraded?.get(service.id) ??
          isDegraded(settings.get(service.id), status, state?.latencyMs),
        groupId: groupIds.get(service.category) ?? null,
        position: service.position,
        pinned: pins.ids.has(service.id),
        pinnedPosition: pins.ids.has(service.id) ? (pinRank.get(service.id) ?? null) : null,
        icon: deviceIcon(service.icon),
        url: deviceAddress(service.url),
        links: service.links.flatMap((link) => {
          const url = deviceAddress(link.url);
          return url ? [{ name: link.name, type: link.type?.name ?? null, url }] : [];
        }),
      };
    })
    // `map` returned a new array, so sorting it in place changes nothing else.
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.name.localeCompare(b.name));
  const count = (status: Availability) => rows.filter((row) => row.status === status).length;
  return withinLimit({
    version: 1,
    generatedAt: new Date(now).toISOString(),
    features: DEVICE_FEATURES.filter((feature) =>
      feature === 'hosts'
        ? sources.hosts
        : feature === 'heartbeats'
          ? sources.heartbeats !== undefined
          : feature === 'capacity'
            ? (sources.capacity?.items.length ?? 0) > 0
            : feature === 'network'
              ? sources.network !== undefined
              : true,
    ),
    ...(sources.network ? { network: sources.network } : {}),
    ...(sources.capacity?.items.length ? { capacity: sources.capacity } : {}),
    summary: {
      total: rows.length,
      online: count('available'),
      offline: count('unavailable'),
      unknown: count('unknown'),
      degraded: rows.filter((row) => row.degraded).length,
    },
    groups: groups.map(({ id, name }) => ({ id, name })),
    services: rows,
    ...(sources.heartbeats
      ? { heartbeats: sources.heartbeats.items, heartbeatsTruncated: sources.heartbeats.truncated }
      : {}),
  });
}

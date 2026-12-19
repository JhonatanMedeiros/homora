import type { DeviceServiceStatus, DeviceStatus } from '@homora/device-contract';

export const FILTERS = ['all', 'attention', 'favorites'] as const;
export type Filter = (typeof FILTERS)[number];

export const needsAttention = (service: DeviceServiceStatus) =>
  service.status !== 'available' || service.degraded;

/** The favorites of this phone; until the person chooses, the services pinned in the web. */
export const favoriteIds = (
  services: readonly DeviceServiceStatus[],
  chosen: readonly number[] | null,
): ReadonlySet<number> =>
  new Set(chosen ?? services.filter((service) => service.pinned).map((service) => service.id));

export function toggleFavorite(
  services: readonly DeviceServiceStatus[],
  chosen: readonly number[] | null,
  id: number,
): number[] {
  const ids = new Set(favoriteIds(services, chosen));
  if (!ids.delete(id)) ids.add(id);
  return [...ids];
}

/** Lower case and without accents, so that "midia" finds "Mídia". */
const folded = (text: string) =>
  text
    .normalize('NFD')
    .replaceAll(/[̀-ͯ]/g, '')
    .toLowerCase();

export type CardGroup = {
  /** Null for services outside every group. */
  id: number | null;
  name: string | null;
  services: DeviceServiceStatus[];
};

/** The cards to show, arranged as in the web. A server without groups keeps its own order. */
export function cardGroups(
  status: DeviceStatus,
  view: { query: string; filter: Filter; favorites: ReadonlySet<number> },
): CardGroup[] {
  const query = folded(view.query.trim());
  const shown = status.services.filter(
    (service) =>
      folded(service.name).includes(query) &&
      (view.filter === 'all' ||
        (view.filter === 'attention' ? needsAttention(service) : view.favorites.has(service.id))),
  );
  const arranged = status.features.includes('cards')
    ? [...shown].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name))
    : shown;
  const known = new Set(status.groups.map((group) => group.id));
  return [
    ...status.groups.map(({ id, name }) => ({
      id,
      name,
      services: arranged.filter((service) => service.groupId === id),
    })),
    {
      id: null,
      name: null,
      services: arranged.filter(
        (service) => service.groupId === null || !known.has(service.groupId),
      ),
    },
  ].filter((group) => group.services.length > 0);
}

/** Rows of a grid, for a list that draws one row at a time. */
export const rows = <T>(items: readonly T[], columns: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / columns) }, (_, index) =>
    items.slice(index * columns, (index + 1) * columns),
  );

/** Offline first, then slow, then without status; maintenance last, since it was planned. */
const severity = (service: DeviceServiceStatus) => {
  if (service.maintenance) return 3;
  if (service.status === 'unavailable') return 0;
  return service.status === 'unknown' ? 2 : 1;
};

/** The services needing attention, the most serious first. */
export const attentionFirst = (services: readonly DeviceServiceStatus[]) =>
  services
    .filter((service) => needsAttention(service))
    .sort((a, b) => severity(a) - severity(b) || a.name.localeCompare(b.name));

/** The favorites in the order the person gave them; pinned ones in the order of the web. */
export function favoriteServices(
  services: readonly DeviceServiceStatus[],
  chosen: readonly number[] | null,
): DeviceServiceStatus[] {
  if (chosen) {
    const byId = new Map(services.map((service) => [service.id, service]));
    return chosen.flatMap((id) => byId.get(id) ?? []);
  }
  return services
    .filter((service) => service.pinned)
    .sort(
      (a, b) =>
        (a.pinnedPosition ?? Infinity) - (b.pinnedPosition ?? Infinity) ||
        a.name.localeCompare(b.name),
    );
}

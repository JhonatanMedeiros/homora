import type { Service } from '@homora/shared';
import type { TvSource } from './source';

/** Synthetic installation for TV Mode tests: two pages, two groups, three services. */
export const service = (id: number, name: string, category: string): Service =>
  ({
    id,
    name,
    category,
    url: `http://192.168.0.${id}:8080/admin?token=synthetic`,
    description: `About ${name}`,
    position: id,
    allowPrivate: true,
  }) as Service;

export function tvSource(change: Partial<TvSource> = {}): TvSource {
  return {
    services: [
      service(1, 'Media', 'Apps'),
      service(2, 'Backup', 'Apps'),
      service(3, 'Router', 'Net'),
    ],
    groups: [
      { id: 10, name: 'Apps', position: 0, pageId: 1 },
      { id: 11, name: 'Net', position: 1, pageId: 2 },
    ] as TvSource['groups'],
    pages: [
      { id: 1, name: 'Home', position: 0, groups: 1, widgets: 0 },
      { id: 2, name: 'Network', position: 1, groups: 1, widgets: 0 },
    ],
    statuses: {
      1: { status: 'available', latencyMs: 20 },
      2: { status: 'unavailable', reason: 'connection-refused', latencyMs: null },
      3: { status: 'available', latencyMs: 5 },
    } as unknown as TvSource['statuses'],
    overview: null,
    probes: [],
    maintenance: [],
    incidents: [
      {
        id: 7,
        monitorId: 2,
        monitorName: 'Backup',
        origin: 'automatic',
        startedAt: 1_000,
        endedAt: null,
        acknowledgement: null,
      },
    ],
    widgets: [],
    ...change,
  };
}

import type { Translate } from '../../i18n/messages.ts';
import type { Change } from './changes.ts';

/** Above this many changes at once, one notification replaces them all. */
export const SEPARATE_LIMIT = 4;

export type Notice = {
  /** A later notice with the same id replaces this one, as a recovery replaces its outage. */
  id: string;
  title: string;
  body: string;
  /** Null when the notice is about several services. */
  serviceId: number | null;
};

export function noticesFor(
  changes: readonly Change[],
  t: Translate,
  formatTime: (iso: string) => string,
): Notice[] {
  if (changes.length > SEPARATE_LIMIT) {
    const down = changes.filter((change) => change.kind === 'down').length;
    return [
      {
        id: 'services',
        title: t('manyChanges', { down, up: changes.length - down }),
        body: changes.map((change) => change.service.name).join(', '),
        serviceId: null,
      },
    ];
  }
  return changes.map(({ kind, service }) => ({
    id: `service-${service.id}`,
    title: t(kind === 'down' ? 'serviceDown' : 'serviceUp', { name: service.name }),
    body:
      kind === 'down' && service.downSince
        ? t('since', { time: formatTime(service.downSince) })
        : '',
    serviceId: service.id,
  }));
}

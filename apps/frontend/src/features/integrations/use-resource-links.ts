import { useCallback, useState } from 'react';
import {
  parseInventory,
  parseLinks,
  viewLink,
  type LinkView,
} from '@homora/integrations/resources/client';
import type { ResourceLink } from '@homora/integrations';
import { resourceLinks } from '@homora/contracts';
import { usePolling } from '@/hooks/use-polling';
import { api } from '@/lib/api-client';
import { readConnection } from '@/lib/connection-reading';

export type CardResource = { link: ResourceLink; view: LinkView; checkedAt?: string };

const REFRESH_MS = 60_000;

/**
 * Integration state of every linked card, once a minute. Each connection is read once per cycle and a
 * failure only affects its own cards ("unavailable"); it never reads as offline and never touches
 * a card.
 */
export function useResourceLinks() {
  const [byService, setByService] = useState<Record<number, CardResource>>({});
  const [tick, setTick] = useState(0);

  usePolling(
    async (signal) => {
      let links: ResourceLink[];
      try {
        links = parseLinks(await api.request(resourceLinks.list, { signal }));
      } catch {
        return;
      }
      if (signal.aborted) return;
      const inventories = new Map<
        number,
        { resources: Parameters<typeof viewLink>[1]; checkedAt?: string }
      >();
      await Promise.all(
        [...new Set(links.map((link) => link.integrationId))].map(async (id) => {
          try {
            const parsed = parseInventory(await readConnection(id, signal, 'resources'));
            inventories.set(id, parsed ?? { resources: null });
          } catch {
            inventories.set(id, { resources: null });
          }
        }),
      );
      if (signal.aborted) return;
      const next: Record<number, CardResource> = {};
      for (const link of links) {
        const inventory = inventories.get(link.integrationId);
        next[link.serviceId] = {
          link,
          view: viewLink(link, inventory?.resources ?? null),
          checkedAt: inventory?.checkedAt,
        };
      }
      setByService(next);
    },
    REFRESH_MS,
    { resetKey: tick },
  );

  const reload = useCallback(() => setTick((value) => value + 1), []);
  return { byService, reload };
}

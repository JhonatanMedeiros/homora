import { useCallback, useEffect, useRef, useState } from 'react';
import { groups as groupRoutes, resourceLinks, services } from '@homora/contracts';
import { t } from '@/i18n';
import { api, apiErrorText } from '@/lib/api-client';
import { readConnection } from './connection-reading';
import { parseInventory, parseLinks } from '@homora/integrations/resources/client';
import type { CardRef, GroupRef } from './connection-model';
import type { IntegrationResource, ResourceLink } from '@homora/integrations';

export type { CardRef, GroupRef } from './connection-model';
export type InventoryState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; resources: IntegrationResource[]; checkedAt?: string };

/**
 * Inventory of one integration connection plus the cards, groups and links needed to act on it.
 * The inventory is read from the authenticated API (the backend caches it for 30 s); a failed read
 * keeps the error visible and never turns into "offline".
 */
export function useResourceInventory(connectionId: number | null) {
  const [inventory, setInventory] = useState<InventoryState>({ status: 'loading' });
  const [links, setLinks] = useState<ResourceLink[]>([]);
  const [cards, setCards] = useState<CardRef[]>([]);
  const [groups, setGroups] = useState<GroupRef[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const generation = useRef(0);

  const loadSide = useCallback(async (signal?: AbortSignal) => {
    const [linkBody, cardBody, groupBody] = await Promise.all([
      api.request(resourceLinks.list, { signal }).catch(() => []),
      api.request(services.list, { signal }).catch(() => []),
      api.request(groupRoutes.list, { signal }).catch(() => []),
    ]);
    if (signal?.aborted) return;
    setLinks(parseLinks(linkBody));
    setCards(cardBody.map(({ id, name, url }) => ({ id, name, url })));
    setGroups(groupBody.map(({ id, name }) => ({ id, name })));
  }, []);

  const loadInventory = useCallback(
    async (refresh: boolean, signal?: AbortSignal) => {
      if (connectionId === null) return;
      const mine = ++generation.current;
      try {
        const body = await readConnection(connectionId, signal, 'resources', refresh).catch(
          (error: unknown) => {
            throw new Error(apiErrorText(error, t('resources.loadError')), { cause: error });
          },
        );
        const parsed = parseInventory(body);
        if (signal?.aborted || mine !== generation.current) return;
        setInventory(
          parsed
            ? { status: 'ready', ...parsed }
            : { status: 'error', message: t('resources.invalidData') },
        );
      } catch (error) {
        if (signal?.aborted || mine !== generation.current) return;
        setInventory({
          status: 'error',
          message: error instanceof Error ? error.message : t('resources.loadError'),
        });
      }
    },
    [connectionId],
  );

  useEffect(() => {
    if (connectionId === null) return;
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data from the server
    void loadInventory(false, controller.signal);
    void loadSide(controller.signal);
    return () => controller.abort();
  }, [connectionId, loadInventory, loadSide]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadInventory(true), loadSide()]);
    } finally {
      setRefreshing(false);
    }
  }, [loadInventory, loadSide]);

  return { inventory, links, cards, groups, refreshing, refresh, reloadSide: loadSide };
}

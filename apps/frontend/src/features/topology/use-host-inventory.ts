import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { hasInventoryDomain } from '@homora/integrations';
import type {
  HostConnection,
  HostGuest,
  HostInventories,
  HostInventory,
  HostNode,
} from '@/features/topology/hosts';
import { integrations } from '@homora/contracts';
import { isRecord } from '@homora/utils';
import { readConnection } from '@/lib/connection-reading';
import { useApiQuery } from '@/lib/server-state';
import { usePolling } from '@/hooks/use-polling';

/**
 * host inventory connections and their guest inventory. The inventory (names and ids) is fetched from
 * the authenticated API only when `enabled` or when `needed` connections are linked, and is kept
 * in memory; the backend caches it for 30 s, so repeated calls do not query the external system.
 */
export function useHostInventory(enabled: boolean, needed: number[]) {
  // The connection list is local (no external call), so it is always read; guest data is not.
  const connectionQuery = useApiQuery(integrations.connections);
  const connectionsLoaded = !connectionQuery.isPending;
  const connections = useMemo<HostConnection[]>(
    () =>
      (connectionQuery.data ?? [])
        .filter((row) => hasInventoryDomain(row.type, 'hosts'))
        .map(({ id, name }) => ({ id, name })),
    [connectionQuery.data],
  );
  const [inventories, setInventories] = useState<HostInventories>({});
  const requested = useRef(new Set<number>());

  const load = useCallback(async (id: number, refresh = false, silent = false) => {
    requested.current.add(id);
    if (!silent) setInventories((current) => ({ ...current, [id]: { status: 'loading' } }));
    let next: HostInventory = { status: 'error' };
    try {
      const { data } = await readConnection(id, undefined, 'guests', refresh);
      if (isRecord(data) && Array.isArray(data.nodes) && Array.isArray(data.guests))
        next = {
          status: 'ready',
          nodes: data.nodes as HostNode[],
          guests: data.guests as HostGuest[],
        };
    } catch {
      /* keep the error state */
    }
    setInventories((current) => ({ ...current, [id]: next }));
  }, []);

  const wanted = enabled ? connections.map((connection) => connection.id) : needed;
  const key = wanted.join(',');
  useEffect(() => {
    const ids = key ? key.split(',').map(Number) : [];
    // Guest inventory for an explicit connection can start before the connection list arrives.
    // An empty key waits for that list, which is the only signal that the first read finished.
    if (!connectionsLoaded && ids.length === 0) return;
    for (const id of ids) if (!requested.current.has(id)) void load(id);
  }, [key, load, connectionsLoaded]);
  // Re-reads the (30 s cached) inventory once a minute, like the monitor status, so the offline
  // banner follows reality. A failed refresh turns the state into "unknown", never "offline".
  usePolling(
    async () => {
      await Promise.all(key.split(',').map((id) => load(Number(id), false, true)));
    },
    60_000,
    { enabled: Boolean(key), immediate: false, resetKey: key },
  );

  return { connections, connectionsLoaded, inventories, reload: load };
}

import { useMemo } from 'react';
import type { Service } from '@homora/shared';
import { useHostInventory } from '@/features/topology/use-host-inventory';

/** The hosts the cards are linked to, read for the Host and Map views and the card form. */
export function useServiceHosts(services: Service[], enabled: boolean) {
  const linkedConnections = useMemo(
    () => [
      ...new Set(services.flatMap((service) => (service.host ? [service.host.connectionId] : []))),
    ],
    [services],
  );
  return useHostInventory(enabled, linkedConnections);
}

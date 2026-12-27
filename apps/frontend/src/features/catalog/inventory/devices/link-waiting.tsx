import { networkDeviceRoutes, networkSourceRoutes } from '@homora/contracts';
import { api } from '@/lib/api-client';
import { useApiQuery } from '@/lib/server-state';
import { useInventoryAction } from '../use-inventory';
import { LinkButton, WaitingReadings } from './waiting-readings';

/** Readings nobody claimed yet, offered to this device. */
export function LinkWaiting({ uid }: { uid: string }) {
  const sources = useApiQuery(networkSourceRoutes.list, undefined, { refetchInterval: 30_000 });
  const link = useInventoryAction((id: number) =>
    api.request(networkDeviceRoutes.link, { params: { uid, id: String(id) } }),
  );
  return (
    <WaitingReadings
      items={sources.data?.unlinked ?? []}
      action={(sighting, item) => (
        <LinkButton
          item={item}
          disabled={link.isPending}
          onClick={() => link.mutate(sighting.id)}
        />
      )}
    />
  );
}

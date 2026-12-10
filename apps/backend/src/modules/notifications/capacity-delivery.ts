import type { NotificationChannel } from './notification-channels.js';
import type {
  CapacityNotificationEvent,
  TransportNotificationEvent,
} from './notification-transitions.js';

/** Capacity uses its own persistent outbox; this makes one channel attempt. */
export function createCapacitySender(
  isStopped: () => boolean,
  row: (id: number) => NotificationChannel | undefined,
  attempt: (
    channel: NotificationChannel,
    event: TransportNotificationEvent,
    url: string,
  ) => Promise<string | null>,
) {
  return async (
    channelId: number,
    event: CapacityNotificationEvent,
  ): Promise<'delivered' | 'failed' | 'cancelled'> => {
    if (isStopped()) return 'cancelled';
    const channel = row(channelId);
    if (!channel || !channel.enabled) return 'cancelled';
    return (await attempt(channel, event, '')) === null ? 'delivered' : 'failed';
  };
}

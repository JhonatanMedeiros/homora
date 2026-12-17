import type { NotificationChannel } from './channels/index.js';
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
  isPaused: () => boolean = () => false,
) {
  return async (
    channelId: number,
    event: CapacityNotificationEvent,
  ): Promise<'delivered' | 'failed' | 'cancelled' | 'paused'> => {
    if (isStopped()) return 'cancelled';
    // Held, not failed: the restore pause leaves the delivery and its attempt count untouched.
    if (isPaused()) return 'paused';
    const channel = row(channelId);
    if (!channel || !channel.enabled) return 'cancelled';
    return (await attempt(channel, event, '')) === null ? 'delivered' : 'failed';
  };
}

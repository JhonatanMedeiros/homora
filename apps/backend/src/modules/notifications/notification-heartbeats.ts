import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { monitors, syncDatabase } from '@homora/db';
import type { IncidentTransition } from '../monitoring/index.js';
import type { createNotificationDelivery } from './notification-delivery.js';

/** Deliver a judged heartbeat transition without feeding it through the probe tracker. */
export function createHeartbeatAnnouncement(
  db: DatabaseSync,
  delivery: ReturnType<typeof createNotificationDelivery>,
) {
  return (transition: IncidentTransition) => {
    const monitor = syncDatabase(db)
      .select({ name: monitors.name })
      .from(monitors)
      .where(eq(monitors.id, transition.serviceId))
      .get();
    if (!monitor) return;
    const reason =
      transition.reason === 'heartbeat-runtime' || transition.reason === 'heartbeat-failed'
        ? transition.reason
        : 'heartbeat-missed';
    delivery.publish(
      [
        {
          event: transition.kind,
          service: { id: transition.serviceId, name: monitor.name },
          status: transition.kind === 'down' ? 'unavailable' : 'available',
          reason,
          httpStatus: null,
          latencyMs: null,
          at: new Date(transition.confirmedAt).toISOString(),
          ...(transition.endedAt === null
            ? {}
            : { outageDurationMs: transition.endedAt - transition.startedAt }),
        },
      ],
      [],
    );
  };
}

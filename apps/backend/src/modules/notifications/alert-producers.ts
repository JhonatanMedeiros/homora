import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { monitors, syncDatabase } from '@homora/db';
import { enqueueAlertEvents } from './alert-enqueue.js';

const producerName = z.string().regex(/^[a-z][a-z0-9-]{0,31}$/u);
const transitionSchema = z
  .object({
    sourceId: z.string().trim().min(1).max(200),
    incidentKey: z.string().trim().min(1).max(200),
    sequence: z.number().int().safe().nonnegative(),
    observedAt: z.iso.datetime({ offset: true }),
    kind: z.enum(['loss', 'return']),
    severity: z.enum(['info', 'warning', 'critical']),
    monitorId: z.number().int().safe().positive().nullable(),
    label: z.string().trim().min(1).max(200),
  })
  .strict();

/** Internal registrations are capabilities. Call the returned producer inside its source transaction. */
export function createAlertProducerRegistry(db: DatabaseSync) {
  const registered = new Set<string>();
  return {
    register(nameInput: string) {
      const name = producerName.parse(nameInput);
      if (registered.has(name)) throw new Error('Alert producer already registered');
      registered.add(name);
      return (input: unknown, now: number) => {
        if (!db.isTransaction) throw new Error('Alert producer requires a source transaction');
        const transition = transitionSchema.parse(input);
        if (
          transition.monitorId !== null &&
          !syncDatabase(db)
            .select({ id: monitors.id })
            .from(monitors)
            .where(eq(monitors.id, transition.monitorId))
            .get()
        )
          throw new Error('Alert producer monitor missing');
        enqueueAlertEvents(
          db,
          [
            {
              event: transition.kind === 'loss' ? 'down' : 'up',
              service: { id: transition.monitorId ?? 0, name: transition.label },
              status: transition.kind === 'loss' ? 'unavailable' : 'available',
              reason: 'unchecked',
              httpStatus: null,
              latencyMs: null,
              at: transition.observedAt,
              producer: {
                name,
                sourceId: transition.sourceId,
                incidentKey: transition.incidentKey,
                sequence: transition.sequence,
                severity: transition.severity,
              },
            },
          ],
          now,
        );
      };
    },
  };
}

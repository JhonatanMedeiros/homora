import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, gt, lte, or } from 'drizzle-orm';
import { z } from 'zod';
import { monitors, serviceMaintenance, syncDatabase } from '@homora/db';
import { evaluateCapacity, type CapacityPolicy, type CapacityState } from './thresholds.js';

const shadowSchema = z.strictObject({
  windowId: z.number().int().nonnegative(),
  state: z.strictObject({
    severity: z.enum(['normal', 'attention', 'critical']),
    lastAt: z.number().nullable(),
    pending: z
      .strictObject({ severity: z.enum(['normal', 'attention', 'critical']), since: z.number() })
      .nullable(),
  }),
});

type Maintenance =
  | { kind: 'active'; windowId: number }
  | { kind: 'missing'; windowId: 0 }
  | { kind: 'inactive'; crossed: boolean };

/** A missing bound monitor is treated as suppressed until a person reviews the binding. */
export function capacityMaintenance(
  db: DatabaseSync,
  serviceId: number | null,
  lastAt: number | null,
  observedAt: number,
  receivedAt: number,
): Maintenance {
  if (serviceId === null) return { kind: 'inactive', crossed: false };
  const store = syncDatabase(db);
  if (!store.select({ id: monitors.id }).from(monitors).where(eq(monitors.id, serviceId)).get())
    return { kind: 'missing', windowId: 0 };
  const active = store
    .select({ id: serviceMaintenance.id })
    .from(serviceMaintenance)
    .where(
      and(
        eq(serviceMaintenance.serviceId, serviceId),
        or(
          and(
            lte(serviceMaintenance.startsAt, observedAt),
            gt(serviceMaintenance.endsAt, observedAt),
          ),
          and(
            lte(serviceMaintenance.startsAt, receivedAt),
            gt(serviceMaintenance.endsAt, receivedAt),
          ),
        ),
      ),
    )
    .orderBy(desc(serviceMaintenance.endsAt))
    .limit(1)
    .get();
  if (active) return { kind: 'active', windowId: active.id };
  const crossed =
    lastAt !== null &&
    Boolean(
      store
        .select({ id: serviceMaintenance.id })
        .from(serviceMaintenance)
        .where(
          and(
            eq(serviceMaintenance.serviceId, serviceId),
            lte(serviceMaintenance.startsAt, observedAt),
            gt(serviceMaintenance.endsAt, lastAt),
          ),
        )
        .limit(1)
        .get(),
    );
  return { kind: 'inactive', crossed };
}

/** Evaluate a parallel state for the audit trail without changing the confirmed incident. */
export function evaluateSuppressed(
  policy: CapacityPolicy,
  confirmed: CapacityState,
  storedShadow: string | null,
  windowId: number,
  reading: { at: number; value: number },
) {
  const saved = storedShadow ? shadowSchema.safeParse(JSON.parse(storedShadow)) : null;
  const previous =
    saved?.success && saved.data.windowId === windowId
      ? saved.data.state
      : { severity: confirmed.severity, lastAt: null, pending: null };
  const next = evaluateCapacity(policy, previous, reading);
  return {
    confirmed: { severity: confirmed.severity, lastAt: reading.at, pending: null },
    shadow: JSON.stringify({ windowId, state: next }),
    transition:
      previous.severity === next.severity
        ? null
        : { previous: previous.severity, next: next.severity },
  };
}

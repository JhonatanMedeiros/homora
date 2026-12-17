import { z } from 'zod';
import { idParams, okResponse } from './common.js';
import { defineRoute } from './route.js';
import { alertSelectorSchema } from './alert-routing.js';

export const alertAcknowledgementSchema = z
  .object({
    incidentId: z.number().int().positive(),
    actor: z.string(),
    acknowledgedAt: z.number().int().nonnegative(),
  })
  .strict();
export const alertSilenceSchema = z
  .object({
    id: z.number().int().positive(),
    selector: alertSelectorSchema,
    reason: z.string(),
    startsAt: z.number().int().nonnegative(),
    endsAt: z.number().int().nonnegative(),
    author: z.string(),
    cancelledAt: z.number().int().nonnegative().nullable(),
    cancelledBy: z.string().nullable(),
  })
  .strict();
export const alertSilenceInputSchema = z
  .object({
    selector: alertSelectorSchema,
    reason: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .refine((value) =>
        Array.from(value).every((character) => {
          const code = character.codePointAt(0) ?? 0;
          return code >= 32 && code !== 127;
        }),
      ),
    durationMs: z
      .number()
      .int()
      .min(60_000)
      .max(30 * 24 * 60 * 60_000),
  })
  .strict();
export type AlertAcknowledgement = z.infer<typeof alertAcknowledgementSchema>;
export type AlertSilence = z.infer<typeof alertSilenceSchema>;

export const alertIncidentSchema = z
  .object({
    id: z.number().int().positive(),
    monitorId: z.number().int().positive(),
    monitorName: z.string(),
    origin: z.enum(['automatic', 'manual']),
    startedAt: z.number().int().nonnegative(),
    endedAt: z.number().int().nonnegative().nullable(),
    acknowledgement: alertAcknowledgementSchema.nullable(),
  })
  .strict();
export type AlertIncident = z.infer<typeof alertIncidentSchema>;
export const alertMeasurementIncidentSchema = z
  .object({
    id: z.number().int().positive(),
    source: z.enum(['local', 'remote']),
    sourceName: z.string().nullable(),
    startedAt: z.number().int().nonnegative(),
    endedAt: z.number().int().nonnegative().nullable(),
    failing: z.number().int().nonnegative(),
    measured: z.number().int().nonnegative(),
    acknowledgement: alertAcknowledgementSchema.nullable(),
  })
  .strict();
export type AlertMeasurementIncident = z.infer<typeof alertMeasurementIncidentSchema>;

const notFound = { invalidParams: { status: 404, code: 'not-found' } } as const;
export const alertControls = {
  incidents: defineRoute({
    method: 'GET',
    path: '/api/alerts/incidents',
    access: 'session',
    query: z
      .object({
        state: z.enum(['all', 'open', 'acknowledged', 'resolved']).default('open'),
        limit: z.coerce.number().int().min(1).max(100).default(20),
        before: z.coerce.number().int().positive().optional(),
      })
      .strict(),
    response: z
      .object({
        items: z.array(alertIncidentSchema),
        nextBefore: z.number().int().positive().nullable(),
      })
      .strict(),
  }),
  measurementIncidents: defineRoute({
    method: 'GET',
    path: '/api/alerts/measurement-incidents',
    access: 'session',
    query: z
      .object({
        state: z.enum(['all', 'open', 'acknowledged', 'resolved']).default('open'),
        limit: z.coerce.number().int().min(1).max(100).default(20),
        before: z.coerce.number().int().positive().optional(),
      })
      .strict(),
    response: z
      .object({
        items: z.array(alertMeasurementIncidentSchema),
        nextBefore: z.number().int().positive().nullable(),
      })
      .strict(),
  }),
  restore: defineRoute({
    method: 'GET',
    path: '/api/alerts/restore',
    access: 'session',
    response: z
      .object({
        pausedAt: z.number().int().nonnegative(),
        snapshotAt: z.number().int().nonnegative().nullable(),
        pendingDeliveries: z.number().int().nonnegative(),
        pendingFollowUps: z.number().int().nonnegative(),
        pendingCapacity: z.number().int().nonnegative(),
      })
      .strict()
      .nullable(),
  }),
  resolveRestore: defineRoute({
    method: 'POST',
    path: '/api/alerts/restore/resolve',
    access: 'session',
    body: z.object({ choice: z.enum(['resume', 'discard']) }).strict(),
    response: okResponse,
    errors: ['not-found'],
  }),
  acknowledgement: defineRoute({
    method: 'GET',
    path: '/api/alerts/incidents/:id/acknowledgement',
    access: 'session',
    params: idParams,
    ...notFound,
    response: alertAcknowledgementSchema.nullable(),
  }),
  acknowledge: defineRoute({
    method: 'PUT',
    path: '/api/alerts/incidents/:id/acknowledgement',
    access: 'session',
    params: idParams,
    ...notFound,
    response: alertAcknowledgementSchema,
    errors: ['incident-not-open'],
  }),
  measurementAcknowledgement: defineRoute({
    method: 'GET',
    path: '/api/alerts/measurement-incidents/:id/acknowledgement',
    access: 'session',
    params: idParams,
    ...notFound,
    response: alertAcknowledgementSchema.nullable(),
  }),
  acknowledgeMeasurement: defineRoute({
    method: 'PUT',
    path: '/api/alerts/measurement-incidents/:id/acknowledgement',
    access: 'session',
    params: idParams,
    ...notFound,
    response: alertAcknowledgementSchema,
    errors: ['incident-not-open'],
  }),
  silences: defineRoute({
    method: 'GET',
    path: '/api/alerts/silences',
    access: 'session',
    response: z.array(alertSilenceSchema),
  }),
  silenceHistory: defineRoute({
    method: 'GET',
    path: '/api/alerts/silences/history',
    access: 'session',
    query: z
      .object({
        limit: z.coerce.number().int().min(1).max(100).default(20),
        before: z.coerce.number().int().positive().optional(),
      })
      .strict(),
    response: z
      .object({
        items: z.array(alertSilenceSchema),
        nextBefore: z.number().int().positive().nullable(),
      })
      .strict(),
  }),
  silence: defineRoute({
    method: 'POST',
    path: '/api/alerts/silences',
    access: 'session',
    body: alertSilenceInputSchema,
    response: alertSilenceSchema,
    status: 201,
  }),
  cancelSilence: defineRoute({
    method: 'POST',
    path: '/api/alerts/silences/:id/cancel',
    access: 'session',
    params: idParams,
    ...notFound,
    response: okResponse,
  }),
};

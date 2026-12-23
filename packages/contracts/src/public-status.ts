import { defineRoute } from './route.js';
import { idParams, shaped } from './common.js';
import { z } from 'zod';
import { publicStatusSettingsSchema, servicePublicSchema } from './monitoring-schemas.js';

export type PublicState = 'up' | 'down' | 'unknown';
export type PublicService = {
  name: string;
  category: string;
  status: PublicState;
  checkedAt: string | null;
  uptime: number | null;
  bars: PublicState[];
  /** One state per day, oldest first. Absent on a server that predates the 90-day view. */
  days?: PublicState[];
  uptime90?: number | null;
};
/** `unavailable`: the monitor could not measure; no service is reported up or down. */
export type PublicMonitoring = 'ok' | 'unavailable';
/** What a person wrote and published on an incident (ADR 0044): plain text, never markup. */
export type PublicIncidentUpdate = {
  phase: 'investigating' | 'identified' | 'monitoring' | 'resolved';
  message: string;
  at: string;
  editedAt: string | null;
};
export type PublicIncident = {
  name: string;
  startedAt: string;
  endedAt: string | null;
  /** Absent on a server that predates incident updates. */
  reported?: boolean;
  /** Newest first. */
  updates?: PublicIncidentUpdate[];
};
export type PublicMaintenance = { name: string; startsAt: string; endsAt: string; active: boolean };
/** Exactly what anonymous visitors of the public status page receive. */
export type PublicStatus = {
  title: string;
  description?: string;
  updatedAt: string;
  /** Absent on a server that predates the measurement guard. */
  monitoring?: PublicMonitoring;
  services: PublicService[];
  incidents?: PublicIncident[];
  maintenance?: PublicMaintenance[];
};
/** The settings of the page and a preview of it, even while it is off. */
export type PublicStatusAdmin = {
  enabled: boolean;
  title: string;
  description: string;
  preview: PublicStatus;
  badges?: { id: number; name: string; slug: string }[];
};

const publicState = z.enum(['up', 'down', 'unknown']);
const publicStatusSchema = shaped<PublicStatus>()(
  z.object({
    title: z.string(),
    description: z.string().optional(),
    updatedAt: z.string(),
    monitoring: z.enum(['ok', 'unavailable']).optional(),
    services: z.array(
      z.object({
        name: z.string(),
        category: z.string(),
        status: publicState,
        checkedAt: z.string().nullable(),
        uptime: z.number().nullable(),
        bars: z.array(publicState),
        days: z.array(publicState).optional(),
        uptime90: z.number().nullable().optional(),
      }),
    ),
    incidents: z
      .array(
        z.object({
          name: z.string(),
          startedAt: z.string(),
          endedAt: z.string().nullable(),
          reported: z.boolean().optional(),
          updates: z
            .array(
              z.object({
                phase: z.enum(['investigating', 'identified', 'monitoring', 'resolved']),
                message: z.string(),
                at: z.string(),
                editedAt: z.string().nullable(),
              }),
            )
            .optional(),
        }),
      )
      .optional(),
    maintenance: z
      .array(
        z.object({
          name: z.string(),
          startsAt: z.string(),
          endsAt: z.string(),
          active: z.boolean(),
        }),
      )
      .optional(),
  }),
);
const publicStatusAdmin = shaped<PublicStatusAdmin>()(
  z.object({
    enabled: z.boolean(),
    title: z.string(),
    description: z.string(),
    preview: publicStatusSchema,
    badges: z.array(z.object({ id: z.number(), name: z.string(), slug: z.string() })).optional(),
  }),
);

export const publicStatus = {
  /** Anonymous status endpoints are rate limited per client. */
  read: defineRoute({
    method: 'GET',
    path: '/api/public/status',
    access: 'public',
    response: publicStatusSchema,
  }),
  badge: defineRoute({
    method: 'GET',
    path: '/api/public/badge/:slug.svg',
    access: 'public',
    params: z.object({ slug: z.string().regex(/^[0-9a-f]{32}$/) }),
    invalidParams: { status: 404, code: 'not-found' },
    response: z.string(),
  }),
  admin: defineRoute({
    method: 'GET',
    path: '/api/public-status/admin',
    access: 'session',
    response: publicStatusAdmin,
  }),
  setAdmin: defineRoute({
    method: 'PUT',
    path: '/api/public-status/admin',
    access: 'session',
    body: publicStatusSettingsSchema,
    response: publicStatusAdmin,
  }),
  setServicePublic: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/public',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'service-not-found' },
    body: servicePublicSchema,
    response: z.object({ id: z.number(), isPublic: z.boolean() }),
  }),
};

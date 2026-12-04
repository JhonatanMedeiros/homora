import { dto } from './common.js';
import { defineRoute } from './route.js';
import { idParams } from './common.js';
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
};

export const publicStatus = {
  /** The only anonymous API path, rate limited per client. */
  read: defineRoute({
    method: 'GET',
    path: '/api/public/status',
    access: 'public',
    response: dto<PublicStatus>(),
  }),
  admin: defineRoute({
    method: 'GET',
    path: '/api/public-status/admin',
    access: 'session',
    response: dto<PublicStatusAdmin>(),
  }),
  setAdmin: defineRoute({
    method: 'PUT',
    path: '/api/public-status/admin',
    access: 'session',
    body: publicStatusSettingsSchema,
    response: dto<PublicStatusAdmin>(),
  }),
  setServicePublic: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/public',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'service-not-found' },
    body: servicePublicSchema,
    response: z.looseObject({ id: z.number(), isPublic: z.boolean() }),
  }),
};

import { z } from 'zod';
import { idParams, okResponse, shaped } from './common.js';
import { channelBody, smtpSettingsBody, smtpTestBody } from './notification-schemas.js';
import { defineRoute } from './route.js';

/** A notification channel without its destination, token or signing secret. */
export type NotificationChannel = {
  id: number;
  name: string;
  type: 'webhook' | 'telegram' | 'ntfy' | 'discord' | 'slack' | 'email';
  locale: 'en' | 'pt-BR';
  enabled: boolean;
  allowPrivate: boolean;
  includeUrl: boolean;
  lastSentAt: string | null;
  lastError: string | null;
  failures: number;
  recipients?: string[];
};
/** The outgoing mail server; the stored password is never sent back, only whether there is one. */
export type SmtpSettings = {
  host: string;
  port: number;
  tlsMode: 'starttls' | 'implicit';
  allowPrivate: boolean;
  username: string;
  hasPassword: boolean;
  fromAddress: string;
};
export type InboxItem = {
  id: number;
  serviceId: number | null;
  incidentId: number | null;
  kind:
    | 'down'
    | 'up'
    | 'measurement-down'
    | 'measurement-up'
    | 'auto-approved'
    | 'capacity-normal'
    | 'capacity-attention'
    | 'capacity-critical';
  serviceName: string;
  confirmedAt: number;
  startedAt: number;
  endedAt: number | null;
  reason: string | null;
  httpStatus: number | null;
  readAt: number | null;
  /** The agent proposal an `auto-approved` entry applied, for its Undo (ADR 0048). */
  proposalId?: string | null;
  /** Monitored without a dashboard card. */
  probe?: boolean;
};
export type InboxPage = { items: InboxItem[]; unread: number; nextBefore: number | null };

const channelSchema = shaped<NotificationChannel>()(
  z.object({
    id: z.number(),
    name: z.string(),
    type: z.enum(['webhook', 'telegram', 'ntfy', 'discord', 'slack', 'email']),
    locale: z.enum(['en', 'pt-BR']),
    enabled: z.boolean(),
    allowPrivate: z.boolean(),
    includeUrl: z.boolean(),
    lastSentAt: z.string().nullable(),
    lastError: z.string().nullable(),
    failures: z.number(),
    recipients: z.array(z.string()).optional(),
  }),
);
const smtpSchema = shaped<SmtpSettings>()(
  z.object({
    host: z.string(),
    port: z.number(),
    tlsMode: z.enum(['starttls', 'implicit']),
    allowPrivate: z.boolean(),
    username: z.string(),
    hasPassword: z.boolean(),
    fromAddress: z.string(),
  }),
);
const inboxPage = shaped<InboxPage>()(
  z.object({
    items: z.array(
      z.object({
        id: z.number(),
        serviceId: z.number().nullable(),
        incidentId: z.number().nullable(),
        kind: z.enum([
          'down',
          'up',
          'measurement-down',
          'measurement-up',
          'auto-approved',
          'capacity-normal',
          'capacity-attention',
          'capacity-critical',
        ]),
        serviceName: z.string(),
        confirmedAt: z.number(),
        startedAt: z.number(),
        endedAt: z.number().nullable(),
        reason: z.string().nullable(),
        httpStatus: z.number().nullable(),
        readAt: z.number().nullable(),
        proposalId: z.string().nullable().optional(),
        probe: z.boolean().optional(),
      }),
    ),
    unread: z.number(),
    nextBefore: z.number().nullable(),
  }),
);

const notFound = { invalidParams: { status: 404, code: 'not-found' } } as const;

export const notifications = {
  smtp: defineRoute({
    method: 'GET',
    path: '/api/notifications/smtp',
    access: 'session',
    // Null until a mail server is saved.
    response: smtpSchema.nullable(),
  }),
  setSmtp: defineRoute({
    method: 'PUT',
    path: '/api/notifications/smtp',
    access: 'session',
    body: smtpSettingsBody,
    response: smtpSchema.nullable(),
  }),
  testSmtp: defineRoute({
    method: 'POST',
    path: '/api/notifications/smtp/test',
    access: 'session',
    body: smtpTestBody,
    response: okResponse,
  }),
  channels: defineRoute({
    method: 'GET',
    path: '/api/notifications/channels',
    access: 'session',
    response: z.array(channelSchema),
  }),
  createChannel: defineRoute({
    method: 'POST',
    path: '/api/notifications/channels',
    access: 'session',
    body: channelBody,
    response: channelSchema,
    status: 201,
  }),
  updateChannel: defineRoute({
    method: 'PUT',
    path: '/api/notifications/channels/:id',
    access: 'session',
    params: idParams,
    ...notFound,
    body: channelBody,
    response: channelSchema,
  }),
  removeChannel: defineRoute({
    method: 'DELETE',
    path: '/api/notifications/channels/:id',
    access: 'session',
    params: idParams,
    ...notFound,
    response: okResponse,
  }),
  /** A failed delivery answers 502 with `ok: false` and the channel's error. */
  testChannel: defineRoute({
    method: 'POST',
    path: '/api/notifications/channels/:id/test',
    access: 'session',
    params: idParams,
    ...notFound,
    response: okResponse,
    errors: ['notification-delivery-failed', 'too-many-attempts'],
  }),
};

export const inbox = {
  list: defineRoute({
    method: 'GET',
    path: '/api/inbox',
    access: 'session',
    query: z
      .object({
        limit: z.coerce.number().int().min(1).max(100).default(20),
        before: z.coerce.number().int().positive().optional(),
      })
      .strict(),
    invalid: 'invalid-query',
    response: inboxPage,
  }),
  readAll: defineRoute({
    method: 'POST',
    path: '/api/inbox/read-all',
    access: 'session',
    response: okResponse,
  }),
  read: defineRoute({
    method: 'POST',
    path: '/api/inbox/:id/read',
    access: 'session',
    params: idParams,
    ...notFound,
    response: okResponse,
  }),
};

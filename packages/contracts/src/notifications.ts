import { z } from 'zod';
import { dto, idParams, listOf, okResponse } from './common.js';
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
  kind: 'down' | 'up' | 'measurement-down' | 'measurement-up' | 'auto-approved';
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

const notFound = { invalidParams: { status: 404, code: 'not-found' } } as const;
/** Channel and mail bodies are checked by the notification settings, which own their rules. */
const settingsBody = z.unknown();

export const notifications = {
  smtp: defineRoute({
    method: 'GET',
    path: '/api/notifications/smtp',
    access: 'session',
    // Null until a mail server is saved.
    response: dto<SmtpSettings>().nullable(),
  }),
  setSmtp: defineRoute({
    method: 'PUT',
    path: '/api/notifications/smtp',
    access: 'session',
    body: settingsBody,
    response: dto<SmtpSettings>().nullable(),
  }),
  testSmtp: defineRoute({
    method: 'POST',
    path: '/api/notifications/smtp/test',
    access: 'session',
    body: settingsBody,
    response: okResponse,
  }),
  channels: defineRoute({
    method: 'GET',
    path: '/api/notifications/channels',
    access: 'session',
    response: listOf<NotificationChannel>(),
  }),
  createChannel: defineRoute({
    method: 'POST',
    path: '/api/notifications/channels',
    access: 'session',
    body: settingsBody,
    response: dto<NotificationChannel>(),
    status: 201,
  }),
  updateChannel: defineRoute({
    method: 'PUT',
    path: '/api/notifications/channels/:id',
    access: 'session',
    params: idParams,
    ...notFound,
    body: settingsBody,
    response: dto<NotificationChannel>(),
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
    errors: ['notification-delivery-failed'],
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
    response: dto<InboxPage>(),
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

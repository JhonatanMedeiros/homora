import { z } from 'zod';
import { AUDIT_KINDS, AUDIT_OUTCOMES } from '@homora/shared';
import { okResponse, shaped } from './common.js';
import { defineRoute } from './route.js';
import {
  auditQuerySchema,
  changeEmailSchema,
  changePasswordSchema,
  profileSchema,
  setupSchema,
} from './account-schemas.js';

export type AccountProfile = { name: string; email: string; twoFactorEnabled: boolean };
/** A signed-in session without its token, which never leaves the server. */
export type AccountSession = {
  id: string;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  current: boolean;
  browser: string | null;
  os: string | null;
};
export type ActivityEvent = {
  id: number;
  createdAt: number;
  kind: (typeof AUDIT_KINDS)[number];
  action: string;
  outcome: (typeof AUDIT_OUTCOMES)[number];
  /** `id` is set for agents, so their events can be matched without relying on the name. */
  actor: { type: 'user' | 'agent' | 'anonymous' | 'system'; name: string | null; id?: string };
  detail: string | null;
  ipAddress: string | null;
  proposalId: string | null;
};
export type ActivityPage = { events: ActivityEvent[]; nextBefore: number | null };

const accountSession = shaped<AccountSession>()(
  z.object({
    id: z.string(),
    ipAddress: z.string().nullable(),
    createdAt: z.string(),
    expiresAt: z.string(),
    current: z.boolean(),
    browser: z.string().nullable(),
    os: z.string().nullable(),
  }),
);
const activityPage = shaped<ActivityPage>()(
  z.object({
    events: z.array(
      z.object({
        id: z.number(),
        createdAt: z.number(),
        kind: z.enum(AUDIT_KINDS),
        action: z.string(),
        outcome: z.enum(AUDIT_OUTCOMES),
        actor: z.object({
          type: z.enum(['user', 'agent', 'anonymous', 'system']),
          name: z.string().nullable(),
          id: z.string().optional(),
        }),
        detail: z.string().nullable(),
        ipAddress: z.string().nullable(),
        proposalId: z.string().nullable(),
      }),
    ),
    nextBefore: z.number().nullable(),
  }),
);
export type AuthStatus = {
  configured: boolean;
  authenticated: boolean;
  /** Browsers only offer a passkey on these origins. */
  passkey: { origins: string[] };
  oidc:
    | { enabled: false }
    | { enabled: true; name: string; linked: boolean; autoRedirect: boolean };
};
const authStatus = shaped<AuthStatus>()(
  z.object({
    configured: z.boolean(),
    authenticated: z.boolean(),
    passkey: z.object({ origins: z.array(z.string()) }),
    oidc: z.discriminatedUnion('enabled', [
      z.object({ enabled: z.literal(false) }),
      z.object({
        enabled: z.literal(true),
        name: z.string(),
        linked: z.boolean(),
        autoRedirect: z.boolean(),
      }),
    ]),
  }),
);

const profileResponse = shaped<AccountProfile>()(
  z.object({ name: z.string(), email: z.string(), twoFactorEnabled: z.boolean() }),
);

export const account = {
  status: defineRoute({
    method: 'GET',
    path: '/api/auth/status',
    access: 'auth-flow',
    response: authStatus,
  }),
  /** Creates the only account; refused once one exists. */
  setup: defineRoute({
    method: 'POST',
    path: '/api/auth/setup',
    access: 'auth-flow',
    body: setupSchema,
    invalid: 'account-setup-failed',
    response: okResponse,
    status: 201,
    errors: ['account-exists'],
  }),
  profile: defineRoute({
    method: 'GET',
    path: '/api/account',
    access: 'session',
    response: profileResponse,
  }),
  /**
   * Which installation and account this session belongs to, so that what a browser keeps for one
   * is never offered to another. Neither value is a secret or says anything about the person.
   */
  identity: defineRoute({
    method: 'GET',
    path: '/api/account/identity',
    access: 'session',
    response: z.object({ installationId: z.string(), accountId: z.string() }),
  }),
  setProfile: defineRoute({
    method: 'PATCH',
    path: '/api/account',
    access: 'session',
    body: profileSchema,
    invalid: 'invalid-profile',
    response: profileResponse,
  }),
  setEmail: defineRoute({
    method: 'PATCH',
    path: '/api/account/email',
    access: 'session',
    body: changeEmailSchema,
    invalid: 'invalid-email',
    response: profileResponse,
  }),
  setPassword: defineRoute({
    method: 'POST',
    path: '/api/account/password',
    access: 'session',
    body: changePasswordSchema,
    invalid: 'invalid-new-password',
    response: okResponse,
  }),
  sessions: defineRoute({
    method: 'GET',
    path: '/api/account/sessions',
    access: 'session',
    response: z.array(accountSession),
  }),
  revokeOtherSessions: defineRoute({
    method: 'POST',
    path: '/api/account/sessions/revoke-others',
    access: 'session',
    response: okResponse,
  }),
  revokeSession: defineRoute({
    method: 'POST',
    path: '/api/account/sessions/:id/revoke',
    access: 'session',
    params: z.strictObject({ id: z.string() }),
    response: okResponse,
  }),
  activity: defineRoute({
    method: 'GET',
    path: '/api/activity',
    access: 'session',
    query: auditQuerySchema,
    invalid: 'invalid-query',
    response: activityPage,
  }),
};

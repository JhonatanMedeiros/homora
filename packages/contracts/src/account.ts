import { z } from 'zod';
import type { AuditKind, AuditOutcome } from '@homora/shared';
import { dto, listOf, okResponse } from './common.js';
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
  kind: AuditKind;
  action: string;
  outcome: AuditOutcome;
  /** `id` is set for agents, so their events can be matched without relying on the name. */
  actor: { type: 'user' | 'agent' | 'anonymous' | 'system'; name: string | null; id?: string };
  detail: string | null;
  ipAddress: string | null;
  proposalId: string | null;
};
export type ActivityPage = { events: ActivityEvent[]; nextBefore: number | null };
export type AuthStatus = {
  configured: boolean;
  authenticated: boolean;
  /** Browsers only offer a passkey on these origins. */
  passkey: { origins: string[] };
  oidc:
    | { enabled: false }
    | { enabled: true; name: string; linked: boolean; autoRedirect: boolean };
};

const profileResponse = z.looseObject({
  name: z.string(),
  email: z.string(),
  twoFactorEnabled: z.boolean(),
}) satisfies z.ZodType<AccountProfile>;

export const account = {
  status: defineRoute({
    method: 'GET',
    path: '/api/auth/status',
    access: 'auth-flow',
    response: dto<AuthStatus>(),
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
    response: listOf<AccountSession>(),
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
    response: dto<ActivityPage>(),
  }),
};

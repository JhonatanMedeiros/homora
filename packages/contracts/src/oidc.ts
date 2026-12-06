import { z } from 'zod';
import { okResponse, shaped } from './common.js';
import { defineRoute } from './route.js';

export type OidcIdentity = {
  createdAt: string;
  /** False once the configured provider changed: the link no longer opens the account. */
  current: boolean;
};
export type OidcProblem = 'unreachable' | 'issuer' | 'endpoints' | 'signing';
export type OidcDraft = {
  issuer: string;
  clientId: string;
  name: string;
  hasSecret: boolean;
  redirectUri: string;
};
/** The sign-in provider as the account sees it; the client secret is never part of it. */
export type OidcAccount = {
  /** A provider is in use: configured and not switched off. */
  enabled: boolean;
  name: string | null;
  /** The address to register at the provider as the redirect (callback) URL. */
  redirectUri: string | null;
  /** The address the provider returns to; set by the server. */
  redirectOrigin: string;
  identity: OidcIdentity | null;
  /** Where the provider comes from. A saved one takes the place of the variables. */
  source: 'saved' | 'environment' | 'none';
  environment: boolean;
  unreadable: boolean;
  provider: { issuer: string; clientId: string; name: string } | null;
  draft: OidcDraft | null;
  disabled: boolean;
  autoRedirect: boolean;
  longSession: boolean;
  health: {
    status: 'unknown' | 'ok' | 'failing';
    failure: OidcProblem | null;
    testedAt: string | null;
  };
};

const password = z.string().min(1).max(1024);
const passwordBody = z.object({ password }).strict();
const view = shaped<OidcAccount>()(
  z.object({
    enabled: z.boolean(),
    name: z.string().nullable(),
    redirectUri: z.string().nullable(),
    redirectOrigin: z.string(),
    identity: z.object({ createdAt: z.string(), current: z.boolean() }).nullable(),
    source: z.enum(['saved', 'environment', 'none']),
    environment: z.boolean(),
    unreadable: z.boolean(),
    provider: z.object({ issuer: z.string(), clientId: z.string(), name: z.string() }).nullable(),
    draft: z
      .object({
        issuer: z.string(),
        clientId: z.string(),
        name: z.string(),
        hasSecret: z.boolean(),
        redirectUri: z.string(),
      })
      .nullable(),
    disabled: z.boolean(),
    autoRedirect: z.boolean(),
    longSession: z.boolean(),
    health: z.object({
      status: z.enum(['unknown', 'ok', 'failing']),
      failure: z.enum(['unreachable', 'issuer', 'endpoints', 'signing']).nullable(),
      testedAt: z.string().nullable(),
    }),
  }),
);
/** Where the browser goes to sign in at the provider. */
const startResponse = z.looseObject({ url: z.string() });

/** The sign-in provider in Account (ADR 0032). Every change asks for the current password. */
export const oidcSettings = {
  read: defineRoute({
    method: 'GET',
    path: '/api/account/oidc',
    access: 'session',
    response: view,
  }),
  /** Without a client id and secret the provider is kept as a draft. */
  save: defineRoute({
    method: 'POST',
    path: '/api/account/oidc/config',
    access: 'session',
    body: z
      .object({
        password,
        issuer: z.string().trim().min(1).max(2048),
        clientId: z.string().trim().max(256).optional(),
        clientSecret: z.string().max(1024).optional(),
        name: z.string().trim().max(40).optional(),
        /** The person saw that the linked identity of another issuer will be removed. */
        confirmIssuerChange: z.boolean().optional(),
        /** The form started from the draft: its secret may be used, and saving completes it. */
        fromDraft: z.boolean().optional(),
      })
      .strict(),
    response: view,
  }),
  preferences: defineRoute({
    method: 'POST',
    path: '/api/account/oidc/preferences',
    access: 'session',
    body: z
      .object({
        password,
        disabled: z.boolean().optional(),
        autoRedirect: z.boolean().optional(),
        longSession: z.boolean().optional(),
      })
      .strict(),
    response: view,
  }),
  discardDraft: defineRoute({
    method: 'POST',
    path: '/api/account/oidc/draft/discard',
    access: 'session',
    body: passwordBody,
    response: view,
  }),
  remove: defineRoute({
    method: 'POST',
    path: '/api/account/oidc/remove',
    access: 'session',
    body: passwordBody,
    response: view,
  }),
  test: defineRoute({
    method: 'POST',
    path: '/api/account/oidc/test',
    access: 'session',
    response: view,
  }),
  unlink: defineRoute({
    method: 'POST',
    path: '/api/account/oidc/unlink',
    access: 'session',
    body: passwordBody,
    response: okResponse,
  }),
};

export const oidc = {
  login: defineRoute({
    method: 'POST',
    path: '/api/auth/oidc/login',
    access: 'auth-flow',
    // An empty body is a plain sign-in.
    body: z.preprocess(
      (value) => value ?? {},
      z.object({ rememberMe: z.boolean().optional(), auto: z.boolean().optional() }).strict(),
    ),
    response: startResponse,
  }),
  link: defineRoute({
    method: 'POST',
    path: '/api/auth/oidc/link',
    access: 'auth-flow',
    body: passwordBody,
    response: startResponse,
  }),
};

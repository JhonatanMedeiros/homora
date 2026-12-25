import type { ConnectionData, Credentials } from './connections/index.js';
import type { IntegrationTransport, IntegrationRegistration } from '@homora/integrations/backend';
import { getAuthorizedResponse, isCookieName } from '../../core/network/index.js';

/** Builds the JSON transport shared by integration reads and host address lookups. */
/** Closed set of authorization formats a built-in profile may choose (ADR 0028). */
const AUTHORIZATION_SCHEMES = { 'access-token': 'AccessToken=' } as const;
const LOGIN_QUERY_KEY = /^[a-z][a-z0-9_]{0,31}$/i;
const LOGIN_QUERY_VALUE = /^[A-Za-z0-9_.-]{1,64}$/;
/** A fixed query is configuration of the wire format, never a place for credentials. */
const LOGIN_QUERY_FORBIDDEN_KEY = /secret|passw|token|key|auth|sid|sig/i;
const safeKey = (key: string) =>
  typeof key === 'string' &&
  /^[A-Za-z_][A-Za-z0-9_-]{0,63}$/.test(key) &&
  !['constructor', 'prototype', '__proto__'].includes(key);
const safePath = (path: readonly string[]) =>
  Array.isArray(path) && path.length > 0 && path.length <= 6 && path.every((key) => safeKey(key));
const readPath = (value: unknown, path: readonly string[]): unknown => {
  let current = value;
  for (const key of path) {
    if (
      !current ||
      typeof current !== 'object' ||
      Array.isArray(current) ||
      !Object.hasOwn(current, key)
    )
      return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
};
function validSuccessCode(code: unknown): boolean {
  if (code === undefined) return true;
  if (!code || typeof code !== 'object' || Array.isArray(code)) return false;
  const { path, value } = code as { path?: unknown; value?: unknown };
  return (
    safePath(path as readonly string[]) &&
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    Math.abs(value) <= 1_000_000
  );
}

const loginRateLimited = () => new Error('Integration authentication rate limited.');

/** Extra codes are read where the success code is, so they need one, and never equal it. */
function validReplyCodes(codes: unknown, success: unknown): boolean {
  if (codes === undefined) return true;
  if (!codes || typeof codes !== 'object' || Array.isArray(codes)) return false;
  const path = (success as { path?: readonly string[] } | undefined)?.path;
  const value = (success as { value?: unknown } | undefined)?.value;
  const { revoked, rateLimited, ...other } = codes as Record<string, unknown>;
  if (path === undefined || Object.keys(other).length > 0) return false;
  if (revoked !== undefined && (!Array.isArray(revoked) || revoked.length === 0)) return false;
  return [...((revoked as unknown[] | undefined) ?? []), rateLimited]
    .filter((code) => code !== undefined)
    .every((code) => code !== value && validSuccessCode({ path, value: code }));
}

export function createIntegrationTransport(
  data: ConnectionData,
  credentials: Credentials,
  invalidJson: 'error' | 'empty' = 'error',
  defaultMaxBodyBytes?: number,
  sessionAuth?: IntegrationRegistration['sessionAuth'],
): IntegrationTransport {
  let session: { id: string; expires: number; ttl: number } | undefined;
  let pending: Promise<string> | undefined;
  const policy = { origins: [new URL(data.url).origin], allowPrivate: data.allowPrivate };
  function validLoginQuery(query: unknown): boolean {
    if (query === undefined) return true;
    if (!query || typeof query !== 'object' || Array.isArray(query)) return false;
    const entries = Object.entries(query);
    const names = new Set(entries.map(([key]) => key.toLowerCase()));
    const credentialValues = new Set([credentials.secret, credentials.tokenId].filter(Boolean));
    return (
      entries.length > 0 &&
      entries.length <= 4 &&
      names.size === entries.length &&
      entries.every(
        ([key, value]) =>
          LOGIN_QUERY_KEY.test(key) &&
          !LOGIN_QUERY_FORBIDDEN_KEY.test(key) &&
          typeof value === 'string' &&
          LOGIN_QUERY_VALUE.test(value) &&
          !credentialValues.has(value),
      )
    );
  }
  /** The declared cookie name, resolved against the connection; undefined when unusable. */
  function cookieName(from: unknown): string | undefined {
    if (typeof from === 'string') return isCookieName(from) ? from : undefined;
    const { configKey, fallback } = (from ?? {}) as { configKey?: string; fallback?: string };
    if (!safeKey(configKey ?? '') || !isCookieName(fallback)) return undefined;
    const given = Object.hasOwn(data, configKey!) ? data[configKey!] : undefined;
    if (given === undefined || given === '') return fallback;
    return isCookieName(given) ? given : undefined;
  }
  function validTokenSource(from: NonNullable<typeof sessionAuth>['tokenFrom']): boolean {
    if (from?.type === 'body') return safePath(from.path);
    return from?.type === 'cookie' && cookieName(from.name) !== undefined;
  }
  function validSendAs(p: NonNullable<typeof sessionAuth>): boolean {
    switch (p.sendAs?.type) {
      case 'bearer':
        return true;
      case 'authorization':
        return Object.hasOwn(AUTHORIZATION_SCHEMES, p.sendAs.scheme);
      case 'header':
        return ['x-ftl-sid', 'x-api-key'].includes(p.sendAs.name);
      case 'cookie':
        return p.tokenFrom.type === 'cookie';
      default:
        return false;
    }
  }
  function validateProfile(): NonNullable<typeof sessionAuth> {
    const p = sessionAuth;
    if (
      !p ||
      !/^\/(?:[a-zA-Z0-9_.~-]+\/)*[a-zA-Z0-9_.~-]+$/.test(p.loginPath) ||
      p.loginPath.split('/').some((part) => part === '.' || part === '..') ||
      p.loginPath.length > 256 ||
      !validLoginQuery(p.loginQuery) ||
      !validSuccessCode(p.successCode) ||
      !validReplyCodes(p.replyCodes, p.successCode) ||
      !p.body ||
      typeof p.body !== 'object' ||
      Array.isArray(p.body) ||
      Object.keys(p.body).length === 0 ||
      Object.keys(p.body).length > 8 ||
      !Object.entries(p.body).every(
        ([key, field]) =>
          safeKey(key) &&
          field &&
          (field.source === 'secret' ||
            field.source === 'tokenId' ||
            (field.source === 'config' && safeKey(field.key))),
      ) ||
      !Object.values(p.body).some((field) => field.source === 'secret') ||
      !validTokenSource(p.tokenFrom) ||
      (p.validPath !== undefined && !safePath(p.validPath)) ||
      (p.validityPath !== undefined && !safePath(p.validityPath)) ||
      (p.validityPath === undefined &&
        (typeof p.defaultValiditySeconds !== 'number' ||
          !Number.isFinite(p.defaultValiditySeconds) ||
          p.defaultValiditySeconds <= 0)) ||
      !['base64', 'printable'].includes(p.tokenFormat) ||
      !validSendAs(p) ||
      typeof p.refreshOnSuccess !== 'boolean'
    )
      throw new Error('Integration authentication unavailable.');
    return p;
  }
  async function login(): Promise<string> {
    const profile = validateProfile();
    if (session && session.expires > Date.now()) return session.id;
    if (pending) return pending;
    const task = (async () => {
      const body: Record<string, string> = Object.create(null) as Record<string, string>;
      for (const [key, field] of Object.entries(profile.body)) {
        const value =
          field.source === 'config'
            ? Object.hasOwn(data, field.key)
              ? data[field.key]
              : undefined
            : credentials[field.source];
        if (typeof value !== 'string' || value.length === 0 || value.length > 4096)
          throw new Error('Integration authentication unavailable.');
        body[key] = value;
      }
      const loginUrl = new URL(profile.loginPath, data.url);
      for (const [key, value] of Object.entries(profile.loginQuery ?? {}))
        loginUrl.searchParams.append(key, value);
      const result = await getAuthorizedResponse(loginUrl.href, policy, {
        jsonBody: JSON.stringify(body),
        sensitiveBody: true,
        maxBodyBytes: 16384,
        ca: credentials.ca,
        ...(profile.tokenFrom.type === 'cookie'
          ? { captureCookie: cookieName(profile.tokenFrom.name) }
          : {}),
      });
      const limited = profile.replyCodes?.rateLimited;
      if (result.status === 429 && limited !== undefined) throw loginRateLimited();
      if (result.status !== 200) throw new Error('Integration authentication failed.');
      // A cookie login may answer with an empty body; parse only when the profile reads from it.
      let parsed: unknown;
      if (
        profile.tokenFrom.type === 'body' ||
        profile.validPath ||
        profile.validityPath ||
        profile.successCode
      )
        try {
          parsed = JSON.parse(result.body) as unknown;
        } catch {
          throw new Error('Integration authentication failed.');
        }
      if (limited !== undefined && readPath(parsed, profile.successCode!.path) === limited)
        throw loginRateLimited();
      const token =
        profile.tokenFrom.type === 'body'
          ? readPath(parsed, profile.tokenFrom.path)
          : result.cookie?.value;
      const validity = profile.validityPath
        ? readPath(parsed, profile.validityPath)
        : ((profile.tokenFrom.type === 'cookie' ? result.cookie?.lifetimeSeconds : undefined) ??
          profile.defaultValiditySeconds);
      const tokenPattern =
        profile.tokenFormat === 'base64'
          ? /^[A-Za-z0-9+/=_-]{1,256}$/
          : /^[\u0021-\u007E]{1,2048}$/;
      if (
        (profile.validPath && readPath(parsed, profile.validPath) !== true) ||
        (profile.successCode &&
          readPath(parsed, profile.successCode.path) !== profile.successCode.value) ||
        typeof token !== 'string' ||
        !tokenPattern.test(token) ||
        typeof validity !== 'number' ||
        !Number.isFinite(validity) ||
        validity <= 0
      )
        throw new Error('Integration authentication failed.');
      const lifetime = Math.min(validity, 86400);
      const ttl = (lifetime - Math.min(5, lifetime * 0.1)) * 1000;
      session = { id: token, expires: Date.now() + ttl, ttl };
      return token;
    })();
    pending = task;
    try {
      return await task;
    } finally {
      if (pending === task) pending = undefined;
    }
  }
  return async (request) => {
    const send = async (sid?: string) =>
      getAuthorizedResponse(new URL(request.path, request.origin).href, policy, {
        headers: {
          ...(request.authorization ? { authorization: request.authorization } : {}),
          ...(request.apiKey ? { 'x-api-key': request.apiKey } : {}),
          ...(request.accept ? { accept: request.accept } : {}),
          ...(sid && sessionAuth?.sendAs.type === 'header'
            ? { [sessionAuth.sendAs.name]: sid }
            : {}),
          ...(sid && sessionAuth?.sendAs.type === 'bearer'
            ? { authorization: `Bearer ${sid}` }
            : {}),
          ...(sid && sessionAuth?.sendAs.type === 'authorization'
            ? { authorization: `${AUTHORIZATION_SCHEMES[sessionAuth.sendAs.scheme]}${sid}` }
            : {}),
        },
        ...(sid && sessionAuth?.sendAs.type === 'cookie' && sessionAuth.tokenFrom.type === 'cookie'
          ? { sessionCookie: { name: cookieName(sessionAuth.tokenFrom.name)!, value: sid } }
          : {}),
        ca: credentials.ca,
        ...((request.maxBodyBytes ?? defaultMaxBodyBytes)
          ? { maxBodyBytes: request.maxBodyBytes ?? defaultMaxBodyBytes }
          : {}),
      });
    /** HTTP 401, or a 200 whose code says the token is gone. */
    const refused = (reply: Awaited<ReturnType<typeof send>>) => {
      if (reply.status === 401) return true;
      const codes: readonly unknown[] | undefined = sessionAuth?.replyCodes?.revoked;
      if (codes === undefined || reply.status !== 200) return false;
      try {
        return codes.includes(readPath(JSON.parse(reply.body), sessionAuth!.successCode!.path));
      } catch {
        return false;
      }
    };
    let sid = sessionAuth ? await login() : undefined;
    let response = await send(sid);
    if (sessionAuth && refused(response)) {
      if (session?.id === sid) session = undefined;
      sid = await login();
      response = await send(sid);
    }
    if (refused(response) && session?.id === sid) session = undefined;
    if (
      sessionAuth?.refreshOnSuccess &&
      response.status >= 200 &&
      response.status < 300 &&
      session &&
      session.id === sid
    )
      session.expires = Date.now() + session.ttl;

    let body: unknown = null;
    if (response.body) {
      try {
        body = JSON.parse(response.body) as unknown;
      } catch {
        if (invalidJson === 'error') throw new Error('Resposta JSON inválida.');
      }
    }
    return {
      status: response.status,
      body,
      ...(response.retryAfterSeconds ? { retryAfterSeconds: response.retryAfterSeconds } : {}),
    };
  };
}

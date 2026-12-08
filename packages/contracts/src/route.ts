import { z } from 'zod';

/**
 * Who may call a route. The backend refuses to start when a route does not declare one, and
 * authenticates every request from this value instead of from its path.
 *
 * - `session`: the signed-in web interface (cookie session, same-origin writes).
 * - `public`: anyone, without credentials (health, public status, static data).
 * - `auth-flow`: the sign-in, sign-up and recovery flows, which create the session.
 * - `device`: a paired phone or watch, with its device token.
 * - `agent-rest`: an agent token on the read-only REST API, checked per scope.
 * - `agent-mcp`: an agent token on the MCP endpoint.
 * - `machine-push`: the remote discovery agent, with its push token.
 * - `heartbeat-push`: the heartbeat ingestion endpoint, with its per-heartbeat token.
 */
export const ACCESS_POLICIES = [
  'session',
  'public',
  'auth-flow',
  'device',
  'agent-rest',
  'agent-mcp',
  'machine-push',
  'heartbeat-push',
] as const;
export type Access = (typeof ACCESS_POLICIES)[number];

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type Schema = z.ZodType;

/**
 * One HTTP endpoint, shared by the server that implements it and the clients that call it.
 * `path` uses Fastify's `:param` syntax. `response` describes the success body: the server parses
 * what a handler returns through it, so a field the contract does not name never leaves the server.
 */
export type RouteContract = {
  readonly method: HttpMethod;
  readonly path: string;
  readonly access: Access;
  readonly params?: Schema;
  readonly query?: Schema;
  readonly body?: Schema;
  /** Success body; `null` for routes that answer without a JSON body. */
  readonly response: Schema | null;
  /** Success status; 200 when omitted. */
  readonly status?: number;
  /** Error code answered with 400 when the query or body does not parse; `invalid-data` by default. */
  readonly invalid?: string;
  /**
   * Answer when the path parameters do not parse: by default the same 400 as `invalid`. Routes that
   * address a record answer 404 with the code of a missing record, as for an unknown id.
   */
  readonly invalidParams?: { readonly status: 400 | 404; readonly code: string };
  /** Error codes the route documents besides `invalid`. */
  readonly errors?: readonly string[];
  /** OpenAPI documentation; ignored at runtime. */
  readonly docs?: { readonly summary?: string; readonly description?: string };
};

/** Declares a route contract, keeping its literal types for inference on both sides. */
export function defineRoute<const C extends RouteContract>(contract: C): C {
  return contract;
}

type Infer<S, Fallback> = S extends Schema ? z.output<S> : Fallback;
type InferInput<S, Fallback> = S extends Schema ? z.input<S> : Fallback;

/** What the server receives after parsing. */
export type ParamsOf<C extends RouteContract> = Infer<C['params'], Record<string, never>>;
export type QueryOf<C extends RouteContract> = Infer<C['query'], Record<string, never>>;
export type BodyOf<C extends RouteContract> = Infer<C['body'], undefined>;
/** What a handler may return; the response schema turns it into the wire body. */
export type ResultOf<C extends RouteContract> = InferInput<C['response'], undefined>;
/** What a client receives after parsing the wire body. */
export type ResponseOf<C extends RouteContract> = Infer<C['response'], undefined>;

/** What a client sends: path parameters, query string and body before the server parses them. */
export type ParamsInput<C extends RouteContract> = InferInput<C['params'], undefined>;
export type QueryInput<C extends RouteContract> = InferInput<C['query'], undefined>;
export type BodyInput<C extends RouteContract> = InferInput<C['body'], undefined>;

/** Fills `:name` segments, encoding each value. Throws when a parameter is missing. */
export function buildPath(path: string, params?: Record<string, unknown>): string {
  return path.replaceAll(/:([A-Za-z0-9_]+)/gu, (_segment, name: string) => {
    const value = params?.[name];
    if (value === undefined || value === null)
      throw new TypeError(`Missing path parameter ${name}`);
    return encodeURIComponent(String(value));
  });
}

const isRoute = (value: unknown): value is RouteContract =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as RouteContract).method === 'string' &&
  typeof (value as RouteContract).path === 'string' &&
  typeof (value as RouteContract).access === 'string';

/** Every route contract in a module namespace or group of routes, once each, in declaration order. */
export function routesIn(value: unknown): RouteContract[] {
  const found = new Set<RouteContract>();
  const seen = new Set<object>();
  const visit = (item: unknown) => {
    if (typeof item !== 'object' || item === null || seen.has(item) || item instanceof z.ZodType)
      return;
    seen.add(item);
    if (isRoute(item)) found.add(item);
    else for (const child of Object.values(item)) visit(child);
  };
  visit(value);
  return [...found];
}

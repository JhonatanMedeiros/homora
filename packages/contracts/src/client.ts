import { isRecord } from '@homora/utils';
import {
  buildPath,
  type BodyInput,
  type ParamsInput,
  type QueryInput,
  type ResponseOf,
  type RouteContract,
} from './route.js';

/** A request that failed: a status outside 2xx, or a body that does not match the contract. */
export class ApiError extends Error {
  readonly status: number;
  /** The stable error code the server sent, when it sent one. */
  readonly code: string | undefined;
  /** The whole error body, for routes that answer details next to the code. */
  readonly body: unknown;
  constructor(status: number, code: string | undefined, body?: unknown) {
    super(code ?? `HTTP ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

// A part is optional when the contract does not declare it or every one of its fields is optional.
type Optional<Key extends string, T> = undefined extends T
  ? { [K in Key]?: Exclude<T, undefined> }
  : Record<string, never> extends T
    ? { [K in Key]?: T }
    : { [K in Key]: T };

/** The arguments a route needs: only the parts its contract declares are accepted. */
export type RequestArgs<C extends RouteContract> = Optional<'params', ParamsInput<C>> &
  Optional<'query', QueryInput<C>> &
  Optional<'body', BodyInput<C>> & {
    signal?: AbortSignal;
    headers?: Record<string, string>;
    /** Raw bytes sent as the body, for uploads; the contract then declares no JSON body. */
    file?: Blob;
    /** `manual` tells a gateway's redirect (status 0) apart from a network failure. */
    redirect?: RequestRedirect;
    cache?: RequestCache;
  };

export type ApiClient = {
  /** Calls a route and returns its body parsed by the contract's response schema. */
  request<C extends RouteContract>(contract: C, args?: RequestArgs<C>): Promise<ResponseOf<C>>;
  /** The URL of a GET route, for links, images and stylesheets. */
  url<C extends RouteContract>(
    contract: C,
    args?: Pick<RequestArgs<C>, 'params' | 'query'>,
  ): string;
};

export type ApiClientOptions = {
  fetch?: typeof fetch;
  baseUrl?: string;
  /** Called with every failed response before it is thrown, such as to end an expired session. */
  onError?: (error: ApiError) => void;
};

function queryString(query: unknown): string {
  if (!isRecord(query)) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) for (const item of value) search.append(key, String(item));
    else search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

/**
 * A fetch client typed by the route contracts. Responses are parsed by the same schemas the server
 * uses; objects ignore fields they do not know, so a newer server never breaks a cached page.
 */
export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const base = options.baseUrl ?? '';
  const url = (contract: RouteContract, args?: { params?: unknown; query?: unknown }) =>
    `${base}${buildPath(contract.path, isRecord(args?.params) ? args.params : undefined)}${queryString(args?.query)}`;
  const fail = (error: ApiError) => {
    options.onError?.(error);
    return error;
  };
  return {
    url,
    async request(contract, args) {
      const request = args as
        | {
            params?: unknown;
            query?: unknown;
            body?: unknown;
            signal?: AbortSignal;
            headers?: Record<string, string>;
            file?: Blob;
            redirect?: RequestRedirect;
            cache?: RequestCache;
          }
        | undefined;
      const hasBody = request?.body !== undefined;
      const file = request?.file;
      const headers = {
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
        ...(file ? { 'Content-Type': 'application/octet-stream' } : {}),
        ...request?.headers,
      };
      // Only what the request needs: GET is fetch's default method.
      const init: RequestInit = {
        ...(contract.method === 'GET' ? {} : { method: contract.method }),
        ...(request?.signal ? { signal: request.signal } : {}),
        ...(request?.redirect ? { redirect: request.redirect } : {}),
        ...(request?.cache ? { cache: request.cache } : {}),
        ...(Object.keys(headers).length > 0 ? { headers } : {}),
        ...(hasBody ? { body: JSON.stringify(request?.body) } : {}),
        ...(file ? { body: file } : {}),
      };
      const response = await (options.fetch ?? fetch)(url(contract, request), init);
      // An empty or non-JSON body reads as undefined: a 204, or an error page from a proxy.
      const body: unknown = await response.json().catch(() => {});
      if (!response.ok) {
        const code = isRecord(body) && typeof body.code === 'string' ? body.code : undefined;
        throw fail(new ApiError(response.status, code, body));
      }
      if (contract.response === null) return undefined as ResponseOf<typeof contract>;
      const parsed = contract.response.safeParse(body);
      if (!parsed.success) throw fail(new ApiError(response.status, 'unexpected-response'));
      return parsed.data as ResponseOf<typeof contract>;
    },
  };
}

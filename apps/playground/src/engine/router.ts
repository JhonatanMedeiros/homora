import { parseJsonBody, unsupportedResponse } from './http';
import { handleGetRoute } from './routes-read';
import { handleWriteRoute } from './routes-write';
import type { PlaygroundStore } from './store';

export type WriteHandler = (
  store: PlaygroundStore,
  method: string,
  pathname: string,
  searchParams: URLSearchParams,
  body: unknown,
) => Response | null;

function abortError(): Error {
  return typeof DOMException === 'undefined'
    ? Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' })
    : new DOMException('The operation was aborted.', 'AbortError');
}

function toUrl(input: RequestInfo | URL): URL {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return new URL(raw, 'http://playground.local');
}

/**
 * Browser-only transport passed to `createApiClient({ fetch })`.
 * Matches supported methods and paths explicitly; never falls back to global `fetch`.
 */
export function createPlaygroundTransport(
  store: PlaygroundStore,
  options?: { handleWrite?: WriteHandler },
): typeof fetch {
  const transport = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (init?.signal?.aborted) throw abortError();

    const url = toUrl(input);
    const method = (
      init?.method ?? (typeof input === 'object' && 'method' in input ? input.method : 'GET')
    ).toUpperCase();
    const { pathname, searchParams } = url;

    // Never allow non-API or cross-origin requests through the local transport.
    if (url.origin !== 'http://playground.local' || !pathname.startsWith('/api/')) {
      return unsupportedResponse(method, pathname);
    }

    if (method === 'GET') {
      const response = handleGetRoute(store, pathname, searchParams);
      if (init?.signal?.aborted) throw abortError();
      return response ?? unsupportedResponse(method, pathname);
    }

    const writeHandler = options?.handleWrite ?? handleWriteRoute;
    const body = parseJsonBody(init);
    const response = writeHandler(store, method, pathname, searchParams, body);
    if (init?.signal?.aborted) throw abortError();
    if (response) return response;

    return unsupportedResponse(method, pathname);
  };

  return transport as typeof fetch;
}

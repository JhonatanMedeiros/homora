import {
  ApiError,
  createApiClient,
  type ApiClient,
  type ApiClientOptions,
} from '@homora/contracts/client';
import { apiError } from '@/i18n';

export { ApiError };

let activeClient: ApiClient = createApiClient();

/**
 * Replaces the active API client at composition time (used by the standalone Playground entry to
 * bind a browser-only transport via `createApiClient({ fetch })`).
 */
export function configureApiClient(options: ApiClientOptions) {
  activeClient = createApiClient(options);
}

/** Restores the default fetch-backed API client. */
export function resetApiClient() {
  activeClient = createApiClient();
}

/**
 * The web's only way to call the API: requests and answers are typed and parsed by the route
 * contracts in `@homora/contracts`. By default it calls the global `fetch` on every request, so the
 * session guard and test doubles that replace it apply.
 */
export const api: ApiClient = {
  request: (contract, args) => activeClient.request(contract, args),
  url: (contract, args) => activeClient.url(contract, args),
};

/** The translated message for a failed request: the server's error code when it sent one. */
export const apiErrorText = (error: unknown, fallback: string) =>
  error instanceof ApiError ? apiError(error.body, fallback) : fallback;

/** Runs a request whose failure the screen shows: it rejects with the translated message. */
export const explained = <T>(request: Promise<T>, fallback: string): Promise<T> =>
  request.catch((error: unknown) => {
    throw new Error(apiErrorText(error, fallback), { cause: error });
  });

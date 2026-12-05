import { ApiError, createApiClient } from '@homora/contracts/client';
import { apiError } from '@/i18n';

export { ApiError };

/**
 * The web's only way to call the API: requests and answers are typed and parsed by the route
 * contracts in `@homora/contracts`. It calls the global `fetch` on every request, so the session
 * guard and test doubles that replace it apply.
 */
export const api = createApiClient();

/** The translated message for a failed request: the server's error code when it sent one. */
export const apiErrorText = (error: unknown, fallback: string) =>
  error instanceof ApiError ? apiError(error.body, fallback) : fallback;

/** Runs a request whose failure the screen shows: it rejects with the translated message. */
export const explained = <T>(request: Promise<T>, fallback: string): Promise<T> =>
  request.catch((error: unknown) => {
    throw new Error(apiErrorText(error, fallback), { cause: error });
  });

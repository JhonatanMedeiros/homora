import { z } from 'zod';

/** What an authentication endpoint answered: its parsed body, or why it failed. */
export type AuthAnswer<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      /** 0 when the server could not be reached. */
      status: number;
      body: unknown;
      /** Seconds to wait before trying again, when the server limited the attempts. */
      retryAfter: number | null;
    };

/**
 * Calls one of Better Auth's own endpoints under `/api/auth/` (sign-in, passkeys, two-step
 * verification). They are the library's routes, not Homora contracts, so each call names the
 * schema its answer must match; objects keep fields a newer library adds.
 */
export async function authRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  body?: object,
): Promise<AuthAnswer<T>> {
  const response = await fetch(
    `/api/auth/${path}`,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {},
  ).catch(() => null);
  if (!response) return { ok: false, status: 0, body: null, retryAfter: null };
  const answer: unknown = await Promise.resolve()
    .then(() => response.json())
    .catch(() => {});
  if (!response.ok) {
    const seconds = Math.ceil(Number(response.headers?.get('x-retry-after')));
    return {
      ok: false,
      status: response.status,
      body: answer,
      retryAfter: Number.isFinite(seconds) && seconds > 0 ? seconds : null,
    };
  }
  const parsed = schema.safeParse(answer);
  return parsed.success
    ? { ok: true, data: parsed.data }
    : { ok: false, status: response.status, body: null, retryAfter: null };
}

/** An answer whose body the caller does not read. */
export const anyAnswer = z.unknown();

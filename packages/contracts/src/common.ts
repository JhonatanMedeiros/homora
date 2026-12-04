import { z } from 'zod';

/**
 * A positive integer path segment. The server receives text; a client may pass a number. Anything
 * else fails, which a route that addresses a record answers as a missing record.
 */
export const numericId = z
  .union([z.number(), z.string().regex(/^\d+$/u)])
  .transform(Number)
  .pipe(z.number().int().safe().positive());

/** `{ id }` path parameters. */
export const idParams = z.strictObject({ id: numericId });

/**
 * A body the server builds from a shared type. Both sides are typed by `T`; at runtime the value
 * passes through unchanged, so fields a newer server adds never break a cached page. Routes whose
 * body must be stripped of undeclared fields (public and agent APIs) declare a full schema instead.
 */
export const dto = <T>() =>
  z.custom<T>(
    (value) => typeof value === 'object' && value !== null && !Array.isArray(value),
    'Expected an object',
  );

/** A list of `dto<T>()` items. */
export const listOf = <T>() => z.array(dto<T>());

/** A scalar or array body typed by `T` and passed through unchanged. */
export const anyOf = <T>() => z.custom<T>(() => true);

/** `{ ok: true }`, the body of a write that has nothing else to say. */
export const okResponse = z.looseObject({ ok: z.literal(true) });

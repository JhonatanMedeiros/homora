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

/** Arrays and objects compared member by member, so identity holds for structurally equal types. */
type Plain<T> = T extends (...args: never[]) => unknown
  ? T
  : T extends readonly (infer I)[]
    ? Plain<I>[]
    : T extends object
      ? { [K in keyof T]: Plain<T[K]> }
      : T;
/** True only when A and B are the same type: no field missing, added or typed differently. */
type Same<A, B> =
  (<X>() => X extends Plain<A> ? 1 : 2) extends <X>() => X extends Plain<B> ? 1 : 2 ? true : false;

/**
 * Checks at compile time that `schema` produces exactly the shared type `T`, then returns it. The
 * schema validates the value at runtime and drops fields it does not name, so it must describe every
 * field the type has: a forgotten optional field would silently vanish from the answer.
 *
 * `shaped<Service>()(serviceSchema)`
 */
export const shaped =
  <T>() =>
  <S extends z.ZodType>(
    schema: S,
    ..._exact: Same<z.output<S>, T> extends true ? [] : [mismatch: 'schema does not match the type']
  ): S =>
    schema;

/** `{ ok: true }`, the body of a write that has nothing else to say. */
export const okResponse = z.object({ ok: z.literal(true) });

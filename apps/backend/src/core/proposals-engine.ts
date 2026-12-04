import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';

/**
 * How one kind of change an agent may propose is validated and applied. Modules define handlers
 * for the kinds they own; the proposal engine stores, reviews, batches and audits proposals
 * without knowing what any kind does.
 */
export type ProposalHandler<K extends string = string, S extends z.ZodType = z.ZodType> = {
  readonly kind: K;
  /** The change's schema. It is checked again when the proposal is approved. */
  readonly change: S;
  // Methods, not function properties: a registry holds handlers of different change types.
  /**
   * Whether this change touches only its own row, so approving it does not make other waiting
   * proposals stale. Changes that are not independent are tied to the configuration version.
   */
  independent?(change: z.output<S>): boolean;
  /**
   * Applies the change inside the review's write transaction and returns the id of the row it
   * affected, when there is one. `authorId` is the proposing agent.
   */
  apply(db: DatabaseSync, change: z.output<S>, authorId: string): number | undefined;
  /** Whether applying the change raises the configuration version; true when omitted. */
  readonly bumpsVersion?: boolean;
};

/** Declares a handler, keeping its kind and change types for the registry's union. */
export function defineProposalHandler<const K extends string, S extends z.ZodType>(
  handler: ProposalHandler<K, S>,
): ProposalHandler<K, S> {
  return handler;
}

type AnyHandler = ProposalHandler<string, z.ZodType>;
/** The union of `{ kind, change }` the handlers accept. */
export type ChangeOf<H extends readonly AnyHandler[]> = {
  [I in keyof H]: H[I] extends ProposalHandler<infer K, infer S>
    ? { kind: K; change: z.output<S> }
    : never;
}[number];

/**
 * The proposal kinds known to the application, built from the handlers the modules contribute.
 * Kinds are unique; registering one twice is a startup error.
 */
export function createProposalRegistry<const H extends readonly AnyHandler[]>(handlers: H) {
  const byKind = new Map<string, AnyHandler>();
  for (const handler of handlers) {
    if (byKind.has(handler.kind)) throw new Error(`Duplicate proposal kind ${handler.kind}`);
    byKind.set(handler.kind, handler);
  }
  const options = handlers.map((handler) =>
    z.strictObject({ kind: z.literal(handler.kind), change: handler.change }),
  );
  const [first, ...rest] = options;
  if (!first) throw new Error('No proposal handlers');
  const changeSchema = z.discriminatedUnion('kind', [first, ...rest]) as unknown as z.ZodType<
    ChangeOf<H>
  >;
  const handlerOf = (kind: string) => {
    const handler = byKind.get(kind);
    if (!handler) throw new Error(`Unknown proposal kind ${kind}`);
    return handler;
  };
  return {
    changeSchema,
    kinds: () => [...byKind.keys()],
    isIndependent(change?: ChangeOf<H>) {
      if (!change) return false;
      return handlerOf(change.kind).independent?.(change.change) ?? false;
    },
    /** Validates and applies a change; call it inside the review's write transaction. */
    apply(db: DatabaseSync, input: ChangeOf<H>, authorId = 'pending') {
      const { kind, change } = changeSchema.parse(input) as { kind: string; change: unknown };
      const handler = handlerOf(kind);
      const affectedId = handler.apply(db, change, authorId);
      if (handler.bumpsVersion !== false)
        db.prepare('UPDATE config_version SET version=version+1 WHERE id=1').run();
      return affectedId;
    },
  };
}

export type ProposalRegistry<H extends readonly AnyHandler[] = readonly AnyHandler[]> = ReturnType<
  typeof createProposalRegistry<H>
>;

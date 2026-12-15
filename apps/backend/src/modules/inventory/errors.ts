import type { FastifyReply } from 'fastify';
import { errorBody, type ErrorCode } from '../../core/http/index.js';

const STATUS: Partial<Record<ErrorCode, number>> = {
  'inventory-not-found': 404,
  'inventory-conflict': 409,
  'inventory-confirmation': 409,
  'inventory-import-stale': 409,
  'inventory-suggestion-stale': 409,
  'inventory-source-unavailable': 502,
  'service-not-found': 404,
};

/** A refusal with a stable code; it never carries what somebody typed. */
export class InventoryError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
    this.status = STATUS[code] ?? 400;
  }
}

const refusal = (reply: FastifyReply, error: unknown) => {
  if (error instanceof InventoryError) return reply.code(error.status).send(errorBody(error.code));
  throw error;
};

/** Turns a refusal into its response; anything else is left to the error handler. */
export function answer<T>(reply: FastifyReply, work: () => T) {
  try {
    return work();
  } catch (error) {
    return refusal(reply, error);
  }
}

export async function answerAsync<T>(reply: FastifyReply, work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    return refusal(reply, error);
  }
}

import type { FastifyReply } from 'fastify';
import { errorBody } from '../../core/http/index.js';
import { KnowledgeError } from './errors.js';

/** Turns a refusal into its response; anything else is left to the error handler. */
export function answer<T>(reply: FastifyReply, work: () => T) {
  try {
    return work();
  } catch (error) {
    if (error instanceof KnowledgeError)
      return reply.code(error.status).send(errorBody(error.code));
    throw error;
  }
}

export {
  createPersonWriter as createKnowledgeWriter,
  type PersonWriter as KnowledgeWriter,
} from '../../core/person-writer.js';

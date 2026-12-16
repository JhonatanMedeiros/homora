import type { FastifyReply, FastifyRequest } from 'fastify';
import type { PersonWriter } from '../../../core/person-writer.js';
import { answer } from '../errors.js';

/** A change to the address plan that answers only that it happened; the id alone is audited. */
export const networkWrite =
  (writer: PersonWriter) =>
  async (request: FastifyRequest, reply: FastifyReply, id: string, work: () => void) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      work();
      record('inventory-network', id);
      return { ok: true as const };
    });
  };

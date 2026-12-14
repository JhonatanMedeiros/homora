import { IMAGE_MAX_BYTES } from '@homora/shared';
import type { FastifyInstance } from 'fastify';
import { errorBody } from '../../core/http/index.js';

/** Accepts a raw picture as the body, within the size limit. Use it in an encapsulated scope. */
export function acceptImageBytes(scope: FastifyInstance) {
  scope.addContentTypeParser(
    ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream'],
    { parseAs: 'buffer', bodyLimit: IMAGE_MAX_BYTES },
    (_request, body, done) => done(null, body),
  );
  scope.setErrorHandler((error, _request, reply) => {
    const status = (error as { statusCode?: number }).statusCode;
    if (status === 413) return reply.code(413).send(errorBody('image-too-large'));
    if (status === 415) return reply.code(415).send(errorBody('image-unsupported'));
    return reply.send(error);
  });
}

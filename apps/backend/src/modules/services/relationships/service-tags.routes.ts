import type { FastifyInstance } from 'fastify';
import { services } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { TagStore } from './service-tags.js';

export function registerServiceTagRoutes(app: FastifyInstance, tags: TagStore) {
  registerRoute(app, services.tags, () => ({ tags: tags.all() }));
  registerRoute(app, services.setTags, ({ params, body, reply }) => {
    const saved = tags.set(params.id, body.tags);
    if (!saved) return reply.code(404).send(errorBody('service-not-found'));
    return { tags: saved };
  });
}

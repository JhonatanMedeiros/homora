import { linkTypes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { FastifyInstance } from 'fastify';
import type { createServiceConfiguration } from './service-configuration.js';
import type { LinkTypeFailure } from './service-link-configuration.js';

type Configuration = ReturnType<typeof createServiceConfiguration>;

const STATUS: Record<LinkTypeFailure, number> = {
  'invalid-link-type': 400,
  'link-type-not-found': 404,
  'link-type-exists': 409,
  'link-type-limit': 409,
};

/**
 * Types of extra address (name and color), shared by every service: list with usage, create,
 * edit, delete. Deleting keeps the addresses that used the type; they just lose it.
 */
export function registerServiceLinkTypeRoutes(app: FastifyInstance, configuration: Configuration) {
  registerRoute(app, linkTypes.list, () => configuration.listLinkTypes());
  registerRoute(app, linkTypes.create, ({ body, reply }) => {
    const result = configuration.createLinkType(body.name, body.color);
    if (!result.ok) return reply.code(STATUS[result.code]).send(errorBody(result.code));
    return { ...result.value, uses: 0 };
  });
  registerRoute(app, linkTypes.update, ({ params, body, reply }) => {
    const result = configuration.updateLinkType(params.id, body);
    if (!result.ok) return reply.code(STATUS[result.code]).send(errorBody(result.code));
    return result.value;
  });
  registerRoute(app, linkTypes.remove, ({ params, reply }) => {
    const result = configuration.removeLinkType(params.id);
    if (!result.ok) return reply.code(STATUS[result.code]).send(errorBody(result.code));
    return { deleted: true as const, uses: result.value.uses };
  });
}

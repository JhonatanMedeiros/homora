import * as contracts from '@homora/contracts';
import { buildOpenApiDocument } from '@homora/contracts/openapi';

const BEARER = 'bearerAuth';

/**
 * The OpenAPI document of the API the web and phone apps use, generated from its route contracts.
 * It has no version of its own: the apps ship with the server, and `/api/v1` is the stable API.
 */
export function webOpenApiDocument() {
  const rest = new Set(contracts.routesIn(contracts.restV1));
  return buildOpenApiDocument({
    info: {
      title: 'Homora web API',
      version: 'unversioned',
      description:
        'The API of the web and phone apps. It changes with each release; integrations use /api/v1.',
    },
    basePath: '',
    routes: contracts.routesIn(contracts).filter((route) => !rest.has(route)),
    security: {
      schemes: {
        session: { type: 'apiKey', in: 'cookie', name: 'homora.session_token' },
        [BEARER]: { type: 'http', scheme: 'bearer' },
      },
      byAccess: {
        session: 'session',
        device: BEARER,
        'agent-mcp': BEARER,
        'agent-rest': BEARER,
        'machine-push': BEARER,
        'heartbeat-push': BEARER,
      },
    },
  });
}

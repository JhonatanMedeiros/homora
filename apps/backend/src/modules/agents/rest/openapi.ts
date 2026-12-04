import { REST_V1_INFO, restV1 } from '@homora/contracts';
import { buildOpenApiDocument } from '@homora/contracts/openapi';

/** The OpenAPI document of `/api/v1`, generated from its route contracts. */
export function restOpenApiDocument() {
  return buildOpenApiDocument({
    info: REST_V1_INFO,
    basePath: '/api/v1',
    routes: Object.values(restV1),
  });
}

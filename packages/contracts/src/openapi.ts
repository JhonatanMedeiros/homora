import { z } from 'zod';
import { ACCESS_POLICIES, type Access, type RouteContract } from './route.js';

type JsonSchema = Record<string, unknown>;
type Info = { title: string; version: string; description?: string };

export type OpenApiOptions = {
  info: Info;
  /** Prefix the paths share; it becomes the document's server URL. */
  basePath: string;
  routes: readonly RouteContract[];
  /** Error statuses every authenticated operation may answer. */
  errorStatuses?: readonly number[];
  /** How each kind of access authenticates, by scheme name; public access needs none. */
  security?: { schemes: Record<string, JsonSchema>; byAccess: Partial<Record<Access, string>> };
};

const BEARER: NonNullable<OpenApiOptions['security']> = {
  schemes: { bearerAuth: { type: 'http', scheme: 'bearer' } },
  byAccess: Object.fromEntries(
    ACCESS_POLICIES.filter((access) => access !== 'public').map((access) => [access, 'bearerAuth']),
  ),
};

const COMPONENTS = '#/components/schemas/';
const uri = (id: string) => `${COMPONENTS}${id}`;
const ref = (id: string) => ({ $ref: uri(id) });

/** Schemas named with `.meta({ id })`, as OpenAPI components. */
function namedSchemas(): Record<string, JsonSchema> {
  const { schemas } = z.toJSONSchema(z.globalRegistry, {
    io: 'output',
    target: 'draft-2020-12',
    uri,
    unrepresentable: 'any',
  });
  const named: Record<string, JsonSchema> = {};
  for (const [id, schema] of Object.entries(schemas)) {
    const { $id: _id, $schema: _schema, ...rest } = schema as JsonSchema;
    named[id] = rest;
  }
  return named;
}

/** One schema as JSON Schema: a reference when it is named, otherwise inlined. */
function toSchema(schema: z.ZodType, io: 'input' | 'output'): JsonSchema {
  const id = z.globalRegistry.get(schema)?.id;
  if (typeof id === 'string') return ref(id);
  const { $schema: _schema, ...rest } = z.toJSONSchema(schema, {
    io,
    target: 'draft-2020-12',
    unrepresentable: 'any',
  }) as JsonSchema;
  // Named schemas used inside an inline one point at the shared components.
  return JSON.parse(JSON.stringify(rest).replaceAll('"#/$defs/', `"${COMPONENTS}`)) as JsonSchema;
}

/** Splits a JSON Schema object into OpenAPI parameters of one location. */
function parameters(schema: z.ZodType | undefined, location: 'path' | 'query') {
  if (!schema) return [];
  const json = toSchema(schema, 'input');
  const properties = (json.properties ?? {}) as Record<string, JsonSchema>;
  const required = new Set((json.required as string[] | undefined) ?? []);
  return Object.entries(properties).map(([name, property]) =>
    Object.assign(
      { name, in: location },
      location === 'path' || (required.has(name) && property.default === undefined)
        ? { required: true }
        : {},
      { schema: property },
    ),
  );
}

function operation(
  route: RouteContract,
  errorStatuses: readonly number[],
  hasError: boolean,
  scheme: string | undefined,
) {
  const errorResponse = {
    description: 'Error',
    content: { 'application/json': { schema: hasError ? ref('Error') : { type: 'object' } } },
  };
  const statuses = scheme === undefined ? [429] : errorStatuses;
  return {
    security: scheme === undefined ? [] : [{ [scheme]: [] }],
    ...(route.docs?.summary ? { summary: route.docs.summary } : {}),
    ...(route.docs?.description ? { description: route.docs.description } : {}),
    parameters: [...parameters(route.params, 'path'), ...parameters(route.query, 'query')],
    responses: {
      [String(route.status ?? 200)]: {
        description: 'Response',
        ...(route.response
          ? { content: { 'application/json': { schema: toSchema(route.response, 'output') } } }
          : {}),
      },
      ...Object.fromEntries(statuses.map((status) => [String(status), errorResponse])),
    },
  };
}

/** The ids of the named schemas a value references, transitively. */
function referenced(value: unknown, named: Record<string, JsonSchema>, found = new Set<string>()) {
  if (Array.isArray(value)) for (const item of value) referenced(item, named, found);
  else if (typeof value === 'object' && value !== null)
    for (const [key, child] of Object.entries(value)) {
      const id =
        key === '$ref' && typeof child === 'string' && child.startsWith(COMPONENTS)
          ? child.slice(COMPONENTS.length)
          : undefined;
      if (id === undefined) referenced(child, named, found);
      else if (!found.has(id)) {
        found.add(id);
        referenced(named[id], named, found);
      }
    }
  return found;
}

/**
 * Builds an OpenAPI 3.1 document from route contracts with Zod's own JSON Schema output. Schemas
 * that carry an `id` in their metadata become named components; the rest are inlined.
 */
export function buildOpenApiDocument(options: OpenApiOptions) {
  const named = namedSchemas();
  const errorStatuses = options.errorStatuses ?? [400, 401, 403, 404, 429];
  const security = options.security ?? BEARER;
  const paths: Record<string, Record<string, unknown>> = {};
  for (const route of options.routes) {
    const path = route.path.slice(options.basePath.length).replaceAll(/:([A-Za-z0-9_]+)/gu, '{$1}');
    paths[path] = {
      ...paths[path],
      [route.method.toLowerCase()]: operation(
        route,
        errorStatuses,
        'Error' in named,
        security.byAccess[route.access],
      ),
    };
  }
  // Components follow the order in which the paths first reference them.
  const used = [...referenced(paths, named)];
  return {
    openapi: '3.1.0',
    info: options.info,
    servers: [{ url: options.basePath }],
    paths,
    components: {
      securitySchemes: security.schemes,
      schemas: Object.fromEntries(used.map((id) => [id, named[id]])),
    },
  };
}

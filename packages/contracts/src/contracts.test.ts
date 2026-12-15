import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ApiError, createApiClient } from './client.js';
import { buildOpenApiDocument } from './openapi.js';
import { REST_V1_INFO, restV1 } from './rest-v1.js';
import { buildPath, defineRoute } from './route.js';
import { shaped } from './common.js';

const item = defineRoute({
  method: 'POST',
  path: '/api/items/:id',
  access: 'session',
  params: z.object({ id: z.coerce.number() }),
  query: z.object({ full: z.enum(['true', 'false']).optional() }),
  body: z.object({ name: z.string() }),
  response: z.object({ id: z.number(), name: z.string() }),
});

function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetch = (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return Promise.resolve(new Response(body === null ? null : JSON.stringify(body), { status }));
  };
  return { calls, fetch: fetch as typeof globalThis.fetch };
}

describe('route contracts', () => {
  it('builds encoded paths and refuses a missing parameter', () => {
    expect(buildPath('/api/items/:id/links/:link', { id: 3, link: 'a b' })).toBe(
      '/api/items/3/links/a%20b',
    );
    expect(() => buildPath('/api/items/:id', {})).toThrow(/id/u);
  });

  it('sends typed requests and parses the answer, ignoring fields the client does not know', async () => {
    const { calls, fetch } = fakeFetch(200, { id: 3, name: 'x', addedLater: true });
    const client = createApiClient({ fetch });
    const result = await client.request(item, {
      params: { id: 3 },
      query: { full: 'true' },
      body: { name: 'x' },
    });
    expect(result).toEqual({ id: 3, name: 'x' });
    expect(calls[0]!.url).toBe('/api/items/3?full=true');
    expect(calls[0]!.init.method).toBe('POST');
    expect(calls[0]!.init.body).toBe('{"name":"x"}');
  });

  it('sends an upload as raw bytes instead of JSON', async () => {
    const upload = defineRoute({
      method: 'PUT',
      path: '/api/upload',
      access: 'session',
      response: z.object({ ok: z.literal(true) }),
    });
    const { calls, fetch } = fakeFetch(200, { ok: true });
    const file = new Blob(['bytes']);
    await createApiClient({ fetch }).request(upload, { file });
    expect(calls[0]!.init.body).toBe(file);
    expect(calls[0]!.init.headers).toEqual({ 'Content-Type': 'application/octet-stream' });
  });

  it('turns error statuses and unexpected bodies into ApiError with the server code', async () => {
    const seen: ApiError[] = [];
    const denied = createApiClient({
      fetch: fakeFetch(404, { code: 'not-found', error: 'Not found.' }).fetch,
      onError: (error) => seen.push(error),
    });
    await expect(
      denied.request(item, { params: { id: 1 }, body: { name: 'x' } }),
    ).rejects.toMatchObject({ status: 404, code: 'not-found' });
    const odd = createApiClient({ fetch: fakeFetch(200, { id: 'x' }).fetch });
    await expect(
      odd.request(item, { params: { id: 1 }, body: { name: 'x' } }),
    ).rejects.toBeInstanceOf(ApiError);
    expect(seen.map((error) => error.code)).toEqual(['not-found']);
  });

  it('answers undefined for routes without a JSON body', async () => {
    const empty = defineRoute({
      method: 'DELETE',
      path: '/api/x',
      access: 'session',
      response: null,
      status: 204,
    });
    const client = createApiClient({ fetch: fakeFetch(204, null).fetch });
    await expect(client.request(empty)).resolves.toBeUndefined();
  });
});

describe('OpenAPI', () => {
  const document = buildOpenApiDocument({
    info: REST_V1_INFO,
    basePath: '/api/v1',
    routes: Object.values(restV1),
  });

  it('documents every REST route with named components and parameters', () => {
    expect(new Set(Object.keys(document.paths))).toEqual(
      new Set(['/incidents', '/openapi.json', '/probes', '/services', '/services/{id}', '/status']),
    );
    expect(new Set(Object.keys(document.components.schemas))).toEqual(
      new Set([
        'Error',
        'Incident',
        'Incidents',
        'Monitor',
        'OpenIncident',
        'Probes',
        'RestProbe',
        'Services',
        'Status',
      ]),
    );
    const incidents = document.paths['/incidents']!.get as { parameters: { name: string }[] };
    expect(incidents.parameters.map((parameter) => parameter.name)).toEqual([
      'open',
      'limit',
      'before',
    ]);
    const service = document.paths['/services/{id}']!.get as {
      parameters: { in: string; required?: boolean }[];
    };
    expect(service.parameters).toMatchObject([{ in: 'path', required: true }]);
    expect(JSON.stringify(document)).not.toContain('$schema');
  });
});

describe('shaped', () => {
  type Item = { id: number; tag?: string; parts: { name: string | null }[] };
  it('accepts only a schema that produces exactly the type, and drops unnamed fields', () => {
    const schema = shaped<Item>()(
      z.object({
        id: z.number(),
        tag: z.string().optional(),
        parts: z.array(z.object({ name: z.string().nullable() })),
      }),
    );
    expect(schema.parse({ id: 1, parts: [], secret: 'x' })).toEqual({ id: 1, parts: [] });
    // The type check is the test here: each line fails to compile without its directive.
    // @ts-expect-error -- the optional `tag` is missing.
    shaped<Item>()(
      z.object({ id: z.number(), parts: z.array(z.object({ name: z.string().nullable() })) }),
    );
    // @ts-expect-error -- a nested field lost its null.
    shaped<Item>()(
      z.object({
        id: z.number(),
        tag: z.string().optional(),
        parts: z.array(z.object({ name: z.string() })),
      }),
    );
  });
});

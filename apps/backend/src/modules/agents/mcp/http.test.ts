import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createDatabase } from '@homora/db';
import { afterEach, expect, it, vi } from 'vitest';
import { createApp } from '../../../app.js';
import * as integrationConnections from '../../integrations/connections/integration-connections.js';
import { createLogger } from '../../../core/logger.js';
import { createTestSession } from '../../../test-support/test-auth.js';
import { createVault } from '../../../core/vault.js';

afterEach(() => vi.restoreAllMocks());

it('authenticates each HTTP request, enforces scopes and revocation, and rejects hostile hosts and origins', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-http-'));
  const path = join(dir, 'data.sqlite');
  const db = createDatabase(path);
  const { auth, cookie } = await createTestSession();
  const probe = createServer();
  await new Promise<void>((resolve) => {
    probe.listen(0, '127.0.0.1', resolve);
  });
  const bound = probe.address();
  if (!bound || typeof bound === 'string') throw new Error('missing port');
  const port = bound.port;
  await new Promise<void>((resolve, reject) => {
    probe.close((error) => (error ? reject(error) : resolve()));
  });
  const app = createApp(db.db, 5173, auth, createVault(path), [], undefined, { apiPort: port });
  const headers = { cookie, origin: 'http://localhost:5173' };
  const agent = await app.inject({
    method: 'POST',
    url: '/api/agents',
    headers,
    payload: { name: 'reader', scopes: ['services:read'] },
  });
  const token = agent.json().token as string;
  const client = new Client({ name: 'test', version: '1' });
  try {
    await app.listen({ port, host: '127.0.0.1' });
    const address = app.server.address();
    if (!address || typeof address === 'string') throw new Error('missing address');
    const url = new URL(`http://127.0.0.1:${address.port}/mcp`);
    const request = (authorization?: string, host = `127.0.0.1:${port}`, origin?: string) =>
      fetch(url, {
        method: 'POST',
        headers: {
          host,
          ...(authorization ? { authorization } : {}),
          ...(origin ? { origin } : {}),
          'content-type': 'application/json',
        },
        body: '{}',
      });
    expect((await request()).status).toBe(401);
    expect(
      (
        await app.inject({
          method: 'POST',
          url: '/mcp',
          headers: { host: 'evil.test', authorization: `Bearer ${token}` },
          payload: {},
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (await request(`Bearer ${token}`, `127.0.0.1:${port}`, 'https://evil.test')).status,
    ).toBe(403);
    const transport = new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { authorization: `Bearer ${token}`, host: `127.0.0.1:${port}` } },
    });
    await client.connect(transport);
    // The reader token sees its read tools only; the proposal tools are not listed to it.
    const listed = (await client.listTools()).tools.map((tool) => tool.name);
    expect(listed).toContain('list_services');
    expect(listed.filter((name) => name.startsWith('propose_'))).toEqual([]);
    expect((await client.callTool({ name: 'list_services' })).isError).not.toBe(true);
    expect(
      (
        await client.callTool({
          name: 'propose_group_change',
          arguments: { op: 'create', name: 'Test' },
        })
      ).isError,
    ).toBe(true);
    // The transport writes the response itself, after Fastify hands the socket over.
    const handled = await request(`Bearer ${token}`);
    expect(handled.status).toBe(406);
    expect(handled.headers.get('x-frame-options')).toBe('DENY');
    expect(handled.headers.get('content-security-policy')).toBe("frame-ancestors 'none'");
    expect(handled.headers.get('cache-control')).toBe('no-store');
    await app.inject({ method: 'POST', url: `/api/agents/${agent.json().id}/revoke`, headers });
    expect((await request(`Bearer ${token}`)).status).toBe(401);
  } finally {
    await client.close();
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('exposes remote push discovery over HTTP only to authorized MCP scopes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-push-http-'));
  const path = join(dir, 'data.sqlite');
  const db = createDatabase(path);
  const { auth, cookie } = await createTestSession();
  const probe = createServer();
  await new Promise<void>((resolve) => {
    probe.listen(0, '127.0.0.1', resolve);
  });
  const address = probe.address();
  if (!address || typeof address === 'string') throw new Error('missing port');
  const port = address.port;
  await new Promise<void>((resolve, reject) => {
    probe.close((error) => (error ? reject(error) : resolve()));
  });
  const app = createApp(db.db, 5173, auth, createVault(path), [], undefined, { apiPort: port });
  const headers = { cookie, origin: 'http://localhost:5173' };
  const source = (
    await app.inject({
      method: 'POST',
      url: '/api/discovery/sources',
      headers,
      payload: { name: 'Remote' },
    })
  ).json();
  await app.inject({
    method: 'POST',
    url: '/docker-push/inventory',
    headers: { authorization: `Bearer ${source.token}` },
    payload: {
      containers: [
        {
          Id: 'c'.repeat(64),
          Names: ['/app'],
          Labels: { 'homora.url': 'https://example.test/?key=hidden' },
        },
      ],
    },
  });
  const identity = (
    await app.inject({
      method: 'POST',
      url: '/api/agents',
      headers,
      payload: { name: 'reader', scopes: ['discovery:read'] },
    })
  ).json();
  const client = new Client({ name: 'test', version: '1' });
  try {
    await app.listen({ port, host: '127.0.0.1' });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), {
        requestInit: { headers: { authorization: `Bearer ${identity.token}` } },
      }),
    );
    const suggestions = await client.callTool({
      name: 'list_docker_push_suggestions',
      arguments: { sourceId: source.id },
    });
    expect(suggestions.isError).not.toBe(true);
    expect(JSON.stringify(suggestions)).toContain('example.test');
    expect(JSON.stringify(suggestions)).not.toContain('hidden');
    expect(
      (
        await client.callTool({
          name: 'propose_docker_push_card',
          arguments: { sourceId: source.id, id: 'c'.repeat(12), inventoryVersion: 1 },
        })
      ).isError,
    ).toBe(true);
  } finally {
    await client.close();
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 15000);

async function reservePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => {
    probe.listen(0, '127.0.0.1', resolve);
  });
  const address = probe.address();
  if (!address || typeof address === 'string') throw new Error('missing port');
  const { port } = address;
  await new Promise<void>((resolve, reject) => {
    probe.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
  return port;
}

it('reuses the shared integration connections instance across MCP HTTP requests', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-mcp-reuse-'));
  const path = join(dir, 'data.sqlite');
  const db = createDatabase(path);
  const { auth, cookie } = await createTestSession();
  const port = await reservePort();
  const createConnectionsSpy = vi.spyOn(integrationConnections, 'createIntegrationConnections');
  const app = createApp(db.db, 5173, auth, createVault(path), [], undefined, { apiPort: port });
  expect(createConnectionsSpy).toHaveBeenCalledTimes(1);
  const agent = (
    await app.inject({
      method: 'POST',
      url: '/api/agents',
      headers: { cookie, origin: 'http://localhost:5173' },
      payload: { name: 'reader', scopes: ['services:read'] },
    })
  ).json();
  const client = new Client({ name: 'test', version: '1' });
  try {
    await app.listen({ port, host: '127.0.0.1' });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), {
        requestInit: { headers: { authorization: `Bearer ${agent.token}` } },
      }),
    );
    await client.callTool({ name: 'list_services' });
    await client.callTool({ name: 'list_services' });
    expect(createConnectionsSpy).toHaveBeenCalledTimes(1);
  } finally {
    await client.close();
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 15000);

it('logs unexpected MCP HTTP errors and returns consistent errorBody responses', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-mcp-errors-'));
  const path = join(dir, 'data.sqlite');
  const db = createDatabase(path);
  const { auth, cookie } = await createTestSession();
  const port = await reservePort();
  const lines: string[] = [];
  const logger = createLogger({ level: 'error', stream: { write: (line) => lines.push(line) } });
  const app = createApp(db.db, 5173, auth, createVault(path), [], undefined, {
    apiPort: port,
    logger,
  });
  const agent = (
    await app.inject({
      method: 'POST',
      url: '/api/agents',
      headers: { cookie, origin: 'http://localhost:5173' },
      payload: { name: 'reader', scopes: ['services:read'] },
    })
  ).json();
  try {
    const unauthorized = await app.inject({
      method: 'POST',
      url: '/mcp',
      headers: { host: `127.0.0.1:${port}` },
      payload: {},
    });
    expect(unauthorized.statusCode).toBe(401);
    expect(unauthorized.json()).toEqual({
      code: 'auth-required',
      error: 'Authentication required.',
    });

    const badHost = await app.inject({
      method: 'POST',
      url: '/mcp',
      headers: { host: 'evil.test', authorization: `Bearer ${agent.token}` },
      payload: {},
    });
    expect(badHost.statusCode).toBe(403);
    expect(badHost.json()).toEqual({
      code: 'origin-not-allowed',
      error: 'Origin not allowed.',
    });

    await app.listen({ port, host: '127.0.0.1' });
    vi.spyOn(StreamableHTTPServerTransport.prototype, 'handleRequest').mockRejectedValueOnce(
      new Error('simulated transport boom'),
    );
    const failed = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${agent.token}`,
        'content-type': 'application/json',
      },
      body: '{}',
    });
    expect(failed.status).toBe(500);
    expect(await failed.json()).toEqual({
      code: 'internal-error',
      error: 'An unexpected server error occurred.',
    });
    expect(lines.some((line) => line.includes('MCP HTTP request failed'))).toBe(true);
    expect(lines.some((line) => line.includes('simulated transport boom'))).toBe(true);
  } finally {
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 15000);

it('lists only the compact tools for /mcp?tools=compact, keeps the default list, and refuses other values', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-http-compact-'));
  const path = join(dir, 'data.sqlite');
  const db = createDatabase(path);
  const { auth, cookie } = await createTestSession();
  const probe = createServer();
  await new Promise<void>((resolve) => {
    probe.listen(0, '127.0.0.1', resolve);
  });
  const bound = probe.address();
  if (!bound || typeof bound === 'string') throw new Error('missing port');
  const port = bound.port;
  await new Promise<void>((resolve, reject) => {
    probe.close((error) => (error ? reject(error) : resolve()));
  });
  const app = createApp(db.db, 5173, auth, createVault(path), [], undefined, { apiPort: port });
  const headers = { cookie, origin: 'http://localhost:5173' };
  const agent = await app.inject({
    method: 'POST',
    url: '/api/agents',
    headers,
    payload: { name: 'reader', scopes: ['services:read'] },
  });
  const token = agent.json().token as string;
  const clients: Client[] = [];
  try {
    await app.listen({ port, host: '127.0.0.1' });
    const address = app.server.address();
    if (!address || typeof address === 'string') throw new Error('missing address');
    const connect = async (query: string) => {
      const client = new Client({ name: 'compact-http-test', version: '1' });
      clients.push(client);
      await client.connect(
        new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${address.port}/mcp${query}`), {
          requestInit: { headers: { authorization: `Bearer ${token}`, host: `127.0.0.1:${port}` } },
        }),
      );
      return client;
    };
    const compact = await connect('?tools=compact');
    expect((await compact.listTools()).tools.map((tool) => tool.name)).toEqual([
      'find_tools',
      'call_tool',
    ]);
    const found = await compact.callTool({
      name: 'call_tool',
      arguments: { name: 'list_services' },
    });
    expect(found.isError).not.toBe(true);
    const scoped = await connect('');
    const scopedNames = (await scoped.listTools()).tools.map((tool) => tool.name);
    expect(scopedNames).toContain('list_services');
    expect(scopedNames).not.toContain('find_tools');
    const refused = await fetch(`http://127.0.0.1:${address.port}/mcp?tools=everything`, {
      method: 'POST',
      headers: {
        host: `127.0.0.1:${port}`,
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: '{}',
    });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toEqual({ code: 'invalid-query', error: 'Invalid query.' });
  } finally {
    for (const client of clients) await client.close();
    await app.close();
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 15000);

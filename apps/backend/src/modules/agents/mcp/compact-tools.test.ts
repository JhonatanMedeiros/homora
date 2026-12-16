import type { DatabaseSync } from 'node:sqlite';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { AGENT_SCOPES } from '@homora/contracts';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, describe, expect, it } from 'vitest';
import { createMcp } from './index.js';
import { createProposalService } from '../proposals/index.js';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

function openDatabase() {
  const storage = createDatabase(':memory:');
  cleanups.push(() => storage.close());
  return getSqliteHandle(storage.db);
}

/** Connects an in-memory client to the compact server that a token builds. */
async function connectCompact(db: DatabaseSync, token: string) {
  const server = createMcp(db, { token, toolSurface: 'compact' });
  const client = new Client({ name: 'compact-test', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  cleanups.push(() => {
    void client.close();
    void server.close();
  });
  return { server, client };
}

/** Connects to the default (scoped) server for the same token, to compare answers. */
async function connectScoped(db: DatabaseSync, token: string) {
  const server = createMcp(db, { token });
  const client = new Client({ name: 'scoped-test', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  cleanups.push(() => {
    void client.close();
    void server.close();
  });
  return client;
}

/** Random identifiers and the expiry time differ between two proposals; nothing else may. */
function normalizeProposal(value: { content: { text: string }[] }) {
  return JSON.stringify({
    ...(JSON.parse(value.content[0].text) as Record<string, unknown>),
    id: 'ID',
    expiresAt: 'EXPIRY',
  }).replace(/Direct group|Call group/gu, 'NAME');
}

function textOf(response: unknown) {
  return JSON.parse(JSON.stringify(response)) as { content: { text: string }[]; isError?: boolean };
}

describe('compact tool surface', () => {
  it('lists only find_tools and call_tool, for a narrow token and for every scope', async () => {
    const db = openDatabase();
    const identities = createProposalService(db);
    for (const scopes of [['services:read'], [...AGENT_SCOPES]]) {
      const { token } = identities.issue(`compact-${scopes.length}`, scopes);
      const { client } = await connectCompact(db, token);
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name)).toEqual(['find_tools', 'call_tool']);
    }
  });

  it('keeps the default listing free of the compact tools', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('scoped', [...AGENT_SCOPES]);
    const client = await connectScoped(db, token);
    const names = (await client.listTools()).tools.map((tool) => tool.name);
    expect(names).not.toContain('find_tools');
    expect(names).not.toContain('call_tool');
    expect(names).toContain('list_services');
  });

  it('finds every tool a narrow token may call by name and title, and only those', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('reader', ['services:read']);
    const { client } = await connectCompact(db, token);
    const found = textOf(await client.callTool({ name: 'find_tools' }));
    const tools = (
      JSON.parse(found.content[0].text) as {
        tools: { name: string; title?: string; inputSchema?: unknown }[];
      }
    ).tools;
    const names = tools.map((tool) => tool.name);
    expect(names).toContain('list_services');
    expect(names.filter((name) => name.startsWith('propose_'))).toEqual([]);
    expect(tools.every((tool) => typeof tool.title === 'string' && !('inputSchema' in tool))).toBe(
      true,
    );
  });

  it('returns the kind and input schema of matching tools for a query', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('card-author', ['proposals:create']);
    const { client } = await connectCompact(db, token);
    const response = textOf(
      await client.callTool({ name: 'find_tools', arguments: { query: 'service card' } }),
    );
    const matches = (
      JSON.parse(response.content[0].text) as {
        tools: { name: string; kind: string; inputSchema: { type: string } }[];
      }
    ).tools;
    expect(matches).toContainEqual(
      expect.objectContaining({
        name: 'propose_service_card',
        kind: 'propose',
        inputSchema: expect.objectContaining({ type: 'object' }),
      }),
    );
    expect(matches.every((tool) => tool.name.startsWith('propose_') || tool.kind === 'read')).toBe(
      true,
    );
  });

  it('answers a call to a tool the token may not use exactly as the direct call does', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('reader', ['services:read']);
    const compact = await connectCompact(db, token);
    const direct = await connectScoped(db, token);
    const args = { op: 'create', name: 'Hidden' };
    const viaCall = await compact.client.callTool({
      name: 'call_tool',
      arguments: { name: 'propose_page_change', arguments: args },
    });
    const viaDirect = await direct.callTool({ name: 'propose_page_change', arguments: args });
    expect(viaCall).toEqual(viaDirect);
    expect(textOf(viaCall)).toMatchObject({
      isError: true,
      content: [{ text: 'Agent identity is missing, revoked, or lacks the required scope.' }],
    });
  });

  it('answers an unknown tool name with a refusal that names it', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('everything', [...AGENT_SCOPES]);
    const { client } = await connectCompact(db, token);
    const response = await client.callTool({
      name: 'call_tool',
      arguments: { name: 'no_such_tool' },
    });
    expect(textOf(response)).toMatchObject({
      isError: true,
      content: [{ text: 'Tool no_such_tool not found' }],
    });
  });

  it('dispatches a read through call_tool with the same answer as the direct call', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('reader', ['services:read']);
    const compact = await connectCompact(db, token);
    const direct = await connectScoped(db, token);
    const viaCall = await compact.client.callTool({
      name: 'call_tool',
      arguments: { name: 'list_services' },
    });
    const viaDirect = await direct.callTool({ name: 'list_services' });
    expect(viaCall).toEqual(viaDirect);
  });

  it('rejects invalid arguments through call_tool with the handler validation', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('card-author', ['proposals:create']);
    const compact = await connectCompact(db, token);
    const direct = await connectScoped(db, token);
    const invalid = { op: 'create' };
    const viaDirect = await direct
      .callTool({ name: 'propose_page_change', arguments: invalid })
      .catch(String);
    const viaCall = await compact.client
      .callTool({
        name: 'call_tool',
        arguments: { name: 'propose_page_change', arguments: invalid },
      })
      .catch(String);
    expect(viaCall).toEqual(viaDirect);
  });

  it('creates the same proposal, review URL and audit rows through call_tool as directly', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('card-author', [
      'proposals:create',
      'groups:propose',
    ]);
    const compact = await connectCompact(db, token);
    const direct = await connectScoped(db, token);
    const auditSince = (mark: number) =>
      db
        .prepare('SELECT actor, action, result, detail FROM audit_events WHERE id > ? ORDER BY id')
        .all(mark) as Record<string, unknown>[];
    const lastAudit = () =>
      (db.prepare('SELECT COALESCE(MAX(id), 0) AS id FROM audit_events').get() as { id: number })
        .id;
    // Different names: an identical pending proposal would be answered without a new row.
    const before = lastAudit();
    const viaDirect = textOf(
      await direct.callTool({
        name: 'propose_group_change',
        arguments: { op: 'create', name: 'Direct group' },
      }),
    );
    const directAudit = auditSince(before);
    const mark = lastAudit();
    const viaCall = textOf(
      await compact.client.callTool({
        name: 'call_tool',
        arguments: {
          name: 'propose_group_change',
          arguments: { op: 'create', name: 'Call group' },
        },
      }),
    );
    const callAudit = auditSince(mark);
    expect(directAudit.length).toBeGreaterThan(0);
    expect(callAudit).toEqual(directAudit);
    expect(normalizeProposal(viaCall)).toEqual(normalizeProposal(viaDirect));
    expect(JSON.parse(viaCall.content[0].text)).toHaveProperty('reviewUrl', '/manage/agents');
  });
});

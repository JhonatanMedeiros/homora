import { DatabaseSync } from 'node:sqlite';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { AGENT_SCOPES } from '@homora/contracts';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterEach, describe, expect, it } from 'vitest';
import { createMcp } from './index.js';
import { declaredTools, type ToolAccess } from '../../../core/mcp-registry.js';
import { createProposalService } from '../proposals/index.js';

/** Tools that also need runtime configuration (a connection, a Docker source) to be available. */
const RUNTIME_CONFIGURED = new Set([
  'test_connection',
  'get_integration_status',
  'list_discovery_suggestions',
  'propose_discovered_card',
]);
const unauthorizedText = 'Agent identity is missing, revoked, or lacks the required scope.';
const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

/** Connects an in-memory client to the MCP server that a token builds. */
async function connectWith(db: DatabaseSync, token: string) {
  const server = createMcp(db, { token });
  const client = new Client({ name: 'scoped-test', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  cleanups.push(() => {
    void client.close();
    void server.close();
  });
  return { server, client };
}

function openDatabase() {
  const storage = createDatabase(':memory:');
  cleanups.push(() => storage.close());
  return getSqliteHandle(storage.db);
}

/**
 * Handlers answer a missing scope with the shared unauthorized result or, for a few reads, with
 * their own sentence about the scope; both are refusals.
 */
function refusedForScope(response: unknown) {
  const text = JSON.stringify(response);
  return text.includes('"isError":true') && /missing, revoked, or lacks/u.test(text);
}

function names(tools: { name: string }[]) {
  return tools.map((tool) => tool.name);
}

function scopesOf(access: ToolAccess): string[] {
  return 'anyOf' in access ? [...access.anyOf] : [...access];
}

describe('scope-filtered tool listing', () => {
  it('lists no proposal tool to a read-only token', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('reader', ['services:read']);
    const { client } = await connectWith(db, token);
    const listed = names((await client.listTools()).tools);
    expect(listed).toContain('list_services');
    expect(listed.filter((name) => name.startsWith('propose_'))).toEqual([]);
    expect(listed).not.toContain('withdraw_proposal');
  });

  it('lists only the proposal tools a proposal-only token may call', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('card-author', ['proposals:create']);
    const { client } = await connectWith(db, token);
    expect(names((await client.listTools()).tools)).toEqual([
      'get_homora_capabilities',
      'withdraw_proposal',
      'list_proposals',
      'get_proposal',
      'propose_batch',
      'propose_service_card',
      'propose_service_links',
      'propose_card_order',
      'propose_revert',
    ]);
  });

  it('lists every tool to a token with every scope', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('everything', [...AGENT_SCOPES]);
    const { server, client } = await connectWith(db, token);
    const { tools } = await client.listTools();
    expect(names(tools)).toEqual(declaredTools(server).map(({ name }) => name));
    expect(tools.length).toBeGreaterThan(90);
  });

  it('keeps the listing of a tool a token may see identical to the SDK definition', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('everything', [...AGENT_SCOPES]);
    const { client } = await connectWith(db, token);
    const tool = (await client.listTools()).tools.find((item) => item.name === 'list_probes');
    expect(tool).toMatchObject({
      name: 'list_probes',
      annotations: { readOnlyHint: true },
      execution: { taskSupport: 'forbidden' },
    });
    expect(tool?.inputSchema.type).toBe('object');
  });

  it('answers a call to a hidden tool with the unauthorized result', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('reader', ['services:read']);
    const { client } = await connectWith(db, token);
    const response = await client.callTool({
      name: 'propose_page_change',
      arguments: { op: 'create', name: 'Hidden' },
    });
    expect(response).toMatchObject({
      isError: true,
      content: [{ type: 'text', text: unauthorizedText }],
    });
  });

  it('keeps credentials out of the listed definitions', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('everything', [...AGENT_SCOPES]);
    const { client } = await connectWith(db, token);
    expect(JSON.stringify(await client.listTools())).not.toContain(token);
  });
});

describe('scope declarations', () => {
  it('declares a non-empty set of known scopes for every registered tool', async () => {
    const db = openDatabase();
    const { token } = createProposalService(db).issue('everything', [...AGENT_SCOPES]);
    const { server } = await connectWith(db, token);
    const tools = declaredTools(server);
    expect(tools.length).toBeGreaterThan(90);
    for (const { name, access } of tools) {
      const scopes = scopesOf(access);
      expect(scopes.length, name).toBeGreaterThan(0);
      for (const scope of scopes) expect(AGENT_SCOPES, `${name} scope ${scope}`).toContain(scope);
    }
    expect(names(tools.map(({ name }) => ({ name })))).toContain('get_homora_capabilities');
  });

  it('derives the capabilities listing from the same declarations as the listing', async () => {
    const db = openDatabase();
    const identities = createProposalService(db);
    const sets = [
      ['services:read'],
      ['proposals:create'],
      ['incidents:read', 'services:read'],
      [...AGENT_SCOPES],
    ];
    for (const [index, scopes] of sets.entries()) {
      const { token } = identities.issue(`caps-${index}`, scopes);
      const { client } = await connectWith(db, token);
      const listed = names((await client.listTools()).tools);
      const capabilities = JSON.parse(
        (
          (await client.callTool({ name: 'get_homora_capabilities' })).content as {
            text: string;
          }[]
        )[0].text,
      ) as { tools: { name: string; requiredScopes: string[]; available: boolean }[] };
      const declared = declaredTools((await connectWith(db, token)).server);
      expect(capabilities.tools.map(({ name }) => name)).toEqual(declared.map(({ name }) => name));
      for (const { name, available, requiredScopes } of capabilities.tools) {
        const declaration = declared.find((item) => item.name === name);
        expect(requiredScopes).toEqual(declaration && scopesOf(declaration.access));
        // A tool that needs runtime configuration may be listed yet unavailable, never the reverse.
        expect(available && !listed.includes(name), name).toBe(false);
        expect(!available && listed.includes(name) && !RUNTIME_CONFIGURED.has(name), name).toBe(
          false,
        );
      }
    }
  });

  it('agrees with what each handler enforces for tools callable without arguments', async () => {
    const db = openDatabase();
    const identities = createProposalService(db);
    const everything = connectWith(db, identities.issue('all', [...AGENT_SCOPES]).token);
    const { server, client: listing } = await everything;
    const definitions = (await listing.listTools()).tools;
    const declared = declaredTools(server);
    const withoutArguments = new Set(
      definitions
        .filter((tool) => (tool.inputSchema.required ?? []).length === 0)
        .map((tool) => tool.name),
    );
    let issued = 0;
    const tokenFor = (scopes: string[]) => identities.issue(`drift-${issued++}`, scopes).token;
    let checked = 0;
    for (const { name, access } of declared) {
      if (!withoutArguments.has(name)) continue;
      checked += 1;
      const scopes = scopesOf(access);
      // A token holding exactly one declared alternative (or all of them) is not refused.
      const grantedScopes = 'anyOf' in access ? [scopes[0]] : scopes;
      const granted = await connectWith(db, tokenFor(grantedScopes));
      const allowed = await granted.client.callTool({ name, arguments: {} });
      expect(refusedForScope(allowed), `${name} with ${grantedScopes.join(',')}`).toBe(false);
      // A token holding none of the declared scopes is refused by the handler.
      // A token needs at least one scope, so a tool that every scope grants has no such token.
      const others = AGENT_SCOPES.filter((scope) => !scopes.includes(scope));
      if (others.length === 0) continue;
      const refused = await connectWith(db, tokenFor(others));
      const denied = await refused.client.callTool({ name, arguments: {} });
      expect(refusedForScope(denied), `${name} without its scopes`).toBe(true);
    }
    expect(checked).toBeGreaterThan(20);
  });
});

import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createProposalService } from '../proposals/index.js';

it('serves the MCP protocol over a separate stdio process with scoped authentication', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-mcp-stdio-'));
  const path = join(dir, 'data.sqlite');
  const storage = createDatabase(path);
  const db = getSqliteHandle(storage.db);
  db.exec(
    "INSERT INTO monitors(id,name) VALUES(1,'Cinema'); INSERT INTO services(id,url,category,description,position) VALUES(1,'https://cinema.example/?token=synthetic-canary','Media','',0)",
  );
  const identity = createProposalService(db).issue('stdio-reader', ['services:read']);
  storage.close();
  const require = createRequire(new URL('../../../../package.json', import.meta.url));
  const transport = new StdioClientTransport({
    command: process.execPath,
    // The workspace packages are read from source, as in every other test (no build needed).
    args: [
      '--conditions=@homora/source',
      '--import',
      require.resolve('tsx'),
      fileURLToPath(new URL('../../../mcp-server.js', import.meta.url)),
    ],
    env: {
      HOMORA_DATABASE_PATH: path,
      HOMORA_AGENT_TOKEN: identity.token,
    },
    stderr: 'pipe',
  });
  const client = new Client({ name: 'stdio-test', version: '1' });
  try {
    await client.connect(transport);
    const listed = (await client.listTools()).tools.map((tool) => tool.name);
    expect(listed).toContain('list_services');
    expect(listed.filter((name) => name.startsWith('propose_'))).toEqual([]);
    const result = await client.callTool({ name: 'list_services' });
    expect(result.isError).not.toBe(true);
    expect(JSON.stringify(result)).toContain('Cinema');
    expect(JSON.stringify(result)).not.toContain('synthetic-canary');
    expect(JSON.stringify(result)).not.toContain(identity.token);
    const denied = await client.callTool({
      name: 'propose_page_change',
      arguments: { op: 'create', name: 'Denied' },
    });
    expect(denied.isError).toBe(true);
  } finally {
    await client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('lists only the compact tools over stdio when HOMORA_MCP_TOOLS is compact, and still calls through them', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'homora-mcp-compact-stdio-'));
  const path = join(dir, 'data.sqlite');
  const storage = createDatabase(path);
  const db = getSqliteHandle(storage.db);
  db.exec("INSERT INTO monitors(id,name) VALUES(1,'Cinema')");
  db.exec(
    "INSERT INTO services(id,url,category,description,position) VALUES(1,'https://cinema.example/','Media','',0)",
  );
  const identity = createProposalService(db).issue('stdio-compact', ['services:read']);
  storage.close();
  const require = createRequire(new URL('../../../../package.json', import.meta.url));
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      '--conditions=@homora/source',
      '--import',
      require.resolve('tsx'),
      fileURLToPath(new URL('../../../mcp-server.js', import.meta.url)),
    ],
    env: {
      HOMORA_DATABASE_PATH: path,
      HOMORA_AGENT_TOKEN: identity.token,
      HOMORA_MCP_TOOLS: 'compact',
    },
    stderr: 'pipe',
  });
  const client = new Client({ name: 'stdio-compact-test', version: '1' });
  try {
    await client.connect(transport);
    const listed = (await client.listTools()).tools.map((tool) => tool.name);
    expect(listed).toEqual(['find_tools', 'call_tool']);
    const result = await client.callTool({
      name: 'call_tool',
      arguments: { name: 'list_services' },
    });
    expect(result.isError).not.toBe(true);
    expect(JSON.stringify(result)).toContain('Cinema');
  } finally {
    await client.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

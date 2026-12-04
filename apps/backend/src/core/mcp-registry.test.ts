import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { describe, expect, it } from 'vitest';
import { defineMcpTools, registerMcpModules } from './mcp-registry.js';

const tool = (name: string) =>
  defineMcpTools<{ calls: string[] }>(name, (server, context) => {
    context.calls.push(name);
    server.registerTool(`${name}_ping`, { description: name }, () => ({ content: [] }));
  });

describe('MCP registry', () => {
  it('registers each module in order with the shared context', () => {
    const context = { calls: [] as string[] };
    registerMcpModules(new McpServer({ name: 'test', version: '0' }), context, [
      tool('services'),
      tool('monitoring'),
    ]);
    expect(context.calls).toEqual(['services', 'monitoring']);
  });

  it('names the module whose tools could not be registered', () => {
    const server = new McpServer({ name: 'test', version: '0' });
    expect(() =>
      registerMcpModules(server, { calls: [] }, [tool('services'), tool('services')]),
    ).toThrow(/module services/u);
  });
});

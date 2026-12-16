import { expect, it } from 'vitest';
import { loadConfig } from './config.js';

it('selects the MCP tool surface from HOMORA_MCP_TOOLS and refuses other values', () => {
  expect(loadConfig({}).mcpToolSurface).toBe('scoped');
  expect(loadConfig({ HOMORA_MCP_TOOLS: 'compact' }).mcpToolSurface).toBe('compact');
  for (const value of ['Compact', 'full', 'scoped'])
    expect(() => loadConfig({ HOMORA_MCP_TOOLS: value })).toThrow('HOMORA_MCP_TOOLS');
});

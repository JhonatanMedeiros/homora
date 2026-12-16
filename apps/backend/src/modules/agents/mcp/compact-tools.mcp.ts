import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AGENT_SCOPES } from '@homora/contracts';
import { z } from 'zod';
import type { McpRuntimeContext } from './tool-context.js';
import {
  accessGranted,
  callRegisteredTool,
  declaredTools,
  registerMcpTool,
  toDefinition,
} from '../../../core/mcp-registry.js';

/** The only tools a compact surface lists; every other tool stays callable by name through `call_tool`. */
export const COMPACT_TOOL_NAMES: ReadonlySet<string> = new Set(['find_tools', 'call_tool']);

const MAX_QUERY_LENGTH = 200;

const textResult = (text: string) => ({ content: [{ type: 'text' as const, text }] });

/**
 * Registers the two tools of the compact surface. They are added only in compact mode, so the
 * scoped listing does not change. Each reaches a tool through its registered handler, which
 * checks the token's scopes, so the answer to a refused call is the one a direct call gets.
 */
export function registerMcpCompactTools(
  server: McpServer,
  context: Pick<McpRuntimeContext, 'authorize'>,
) {
  const holds = (scope: string) => Boolean(context.authorize(scope));
  registerMcpTool(
    server,
    'find_tools',
    {
      scopes: { anyOf: AGENT_SCOPES },
      title: 'Find tools',
      description:
        'Lists the tools this token may call. With a query, returns the matching tools with their kind (read or propose) and input schema. Without a query, returns every tool name and title.',
      inputSchema: {
        query: z.string().trim().max(MAX_QUERY_LENGTH).optional(),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    },
    ({ query }) => {
      const visible = declaredTools(server).filter(({ access }) => accessGranted(access, holds));
      const terms = (query ?? '').toLowerCase().split(/\s+/u).filter(Boolean);
      if (terms.length === 0)
        return textResult(
          JSON.stringify({
            tools: visible.map(({ name, tool }) => ({ name, title: tool.title ?? name })),
          }),
        );
      const matches = visible.flatMap(({ name, tool }) => {
        const definition = toDefinition(name, tool);
        const haystack =
          `${name} ${definition.title ?? ''} ${definition.description ?? ''}`.toLowerCase();
        if (!terms.every((term) => haystack.includes(term))) return [];
        return [
          {
            name,
            title: definition.title ?? name,
            kind: definition.annotations?.readOnlyHint === true ? 'read' : 'propose',
            inputSchema: definition.inputSchema,
          },
        ];
      });
      return textResult(JSON.stringify({ tools: matches }));
    },
  );
  registerMcpTool(
    server,
    'call_tool',
    {
      scopes: { anyOf: AGENT_SCOPES },
      title: 'Call tool',
      description:
        'Calls a tool by the name find_tools returned, with its arguments. The call is checked and answered exactly as a direct call to that tool.',
      inputSchema: {
        name: z.string().min(1).max(100),
        arguments: z.record(z.string(), z.unknown()).optional(),
      },
    },
    ({ name, arguments: args }, extra) => {
      if (!declaredTools(server).some((tool) => tool.name === name))
        return {
          content: [{ type: 'text' as const, text: `Tool ${name} not found` }],
          isError: true,
        };
      return callRegisteredTool(server, name, args, extra);
    },
  );
}

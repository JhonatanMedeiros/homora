import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

/**
 * These read Docker or Proxmox before proposing. A dry run keeps a write transaction open, and
 * awaiting inside it would let other requests on the same connection run in it and be undone.
 */
const ASYNC_PROPOSAL_TOOLS = new Set([
  'propose_discovered_card',
  'propose_discovered_cards',
  'propose_host_link',
]);

const DRY_RUN_HINT =
  ' With dryRun: true, the change is validated and returned as the reviewer would see it, and nothing is saved.';

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean };
type Handler = (args: Record<string, unknown>, extra: unknown) => ToolResult | Promise<ToolResult>;

/** Identifiers of a dry run name nothing: the proposals were never saved. */
const unsaved = (item: unknown) =>
  item && typeof item === 'object' ? { ...item, id: undefined, batchId: undefined } : item;

/** Adds `dryRun` and `reviewUrl` to a successful proposal response. */
function decorate(response: ToolResult, dryRun: boolean, reviewUrl: string): ToolResult {
  const [first] = response.content;
  if (response.isError || !first) return response;
  try {
    const value = JSON.parse(first.text) as unknown;
    if (!value || typeof value !== 'object' || Array.isArray(value)) return response;
    const record = value as Record<string, unknown>;
    const decorated = dryRun
      ? {
          ...(unsaved(record) as Record<string, unknown>),
          ...(Array.isArray(record.proposals) ? { proposals: record.proposals.map(unsaved) } : {}),
          dryRun: true,
        }
      : { ...record, reviewUrl };
    return { ...response, content: [{ type: 'text', text: JSON.stringify(decorated) }] };
  } catch {
    // A response that is not a JSON object is returned unchanged.
    return response;
  }
}

/**
 * Every `propose_*` tool registered after this call accepts `dryRun` (when its handler is
 * synchronous) and answers with a `reviewUrl` pointing to the screen where a person decides.
 */
export function withProposalOptions(
  server: McpServer,
  options: { dryRun: <T>(work: () => T) => T; reviewUrl: string },
) {
  const register = server.registerTool.bind(server) as (
    name: string,
    config: { inputSchema?: unknown; description?: string } & Record<string, unknown>,
    handler: Handler,
  ) => unknown;
  const patched = (
    name: string,
    config: { inputSchema?: unknown; description?: string } & Record<string, unknown>,
    handler: Handler,
  ) => {
    if (!name.startsWith('propose_')) return register(name, config, handler);
    if (ASYNC_PROPOSAL_TOOLS.has(name))
      return register(name, config, async (args, extra) =>
        decorate(await handler(args, extra), false, options.reviewUrl),
      );
    const flag = { dryRun: z.boolean().optional() };
    const schema = config.inputSchema;
    const inputSchema =
      schema instanceof z.ZodObject ? schema.extend(flag) : { ...(schema as object), ...flag };
    return register(
      name,
      { ...config, inputSchema, description: `${config.description ?? ''}${DRY_RUN_HINT}` },
      async ({ dryRun, ...args }, extra) => {
        if (dryRun !== true) return decorate(await handler(args, extra), false, options.reviewUrl);
        // The handler runs synchronously to its end inside the transaction, which is then undone.
        let pending: ToolResult | Promise<ToolResult> | undefined;
        options.dryRun(() => {
          pending = handler(args, extra);
        });
        return decorate(await pending!, true, options.reviewUrl);
      },
    );
  };
  (server as unknown as { registerTool: typeof patched }).registerTool = patched;
}

/** Where a person reviews proposals: absolute when Homora knows its own address. */
export function reviewUrlOf(allowedOrigins = process.env.HOMORA_ALLOWED_ORIGINS) {
  const origin = allowedOrigins?.split(',')[0]?.trim();
  try {
    return origin ? new URL('/manage/agents', new URL(origin).origin).href : '/manage/agents';
  } catch {
    // An invalid setting is rejected at startup; a relative path is still useful here.
    return '/manage/agents';
  }
}

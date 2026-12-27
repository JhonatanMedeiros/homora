/**
 * Network questions an agent may ask with `network:read`. Read only, bounded and free of text that
 * came from the network: no address, hostname, client, SSID, interface or equipment name.
 */
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { createAuditLog, type AuditLog } from '../../core/audit.js';
import { registerMcpTool } from '../../core/mcp-registry.js';
import type { McpToolContext } from '../agents/index.js';
import { readNetworkAvailability } from './availability.js';
import { readNetworkImpact } from './impact.js';
import { readNetworkTrends, TREND_PERIODS } from './trends.js';

type Context = Pick<
  McpToolContext,
  'database' | 'authorize' | 'unauthorized' | 'failed' | 'result'
>;

const reads = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
const NO_NAMES =
  ' Answers carry no names or addresses, only codes, numbers and references; null means unknown, not zero.';

export function registerMcpNetworkTools(server: McpServer, context: Context) {
  const { database, authorize, unauthorized, failed, result } = context;
  let audit: AuditLog | undefined;
  /** Runs a read for an agent that holds the scope now, and records it, answered or not. */
  const read = (tool: string, work: () => unknown) => {
    const agent = authorize('network:read');
    if (!agent) return unauthorized();
    const record = (outcome: 'ok' | 'failed') =>
      (audit ??= createAuditLog(database)).record({
        actor: agent,
        action: 'network-read',
        result: outcome,
        detail: tool,
      });
    try {
      const value = work();
      // A missing incident still tells the agent something: whether that identifier exists.
      if (value === null) {
        record('failed');
        return {
          content: [
            { type: 'text' as const, text: JSON.stringify({ code: 'incident-not-found' }) },
          ],
          isError: true as const,
        };
      }
      const answer = result(value);
      record('ok');
      return answer;
    } catch (error) {
      record('failed');
      return failed(error);
    }
  };
  registerMcpTool(
    server,
    'get_network_availability',
    {
      scopes: ['network:read'],
      description: `Whether the internet and local connectivity references answer now, and how current the readings of each network source are, with access points counted.${NO_NAMES}`,
      annotations: reads,
    },
    () => read('get_network_availability', () => readNetworkAvailability(database)),
  );
  registerMcpTool(
    server,
    'get_network_trends',
    {
      scopes: ['network:read'],
      description: `Answered and failed connectivity checks, and recorded interface traffic in bytes, over 24h (default), 7d, 30d or 90d in at most 45 points.${NO_NAMES}`,
      inputSchema: {
        period: z.enum(TREND_PERIODS).optional(),
        connectionId: z.number().int().positive().safe().optional(),
      },
      annotations: reads,
    },
    ({ period = '24h', connectionId }) =>
      read('get_network_trends', () => readNetworkTrends(database, { period, connectionId })),
  );
  registerMcpTool(
    server,
    'get_network_impact',
    {
      scopes: ['network:read'],
      description: `What may be causing the current failures, or one incident, with the evidence for and against. Every cause is an inference, marked probable or only possible.${NO_NAMES}`,
      inputSchema: { incidentId: z.number().int().positive().safe().optional() },
      annotations: reads,
    },
    ({ incidentId }) =>
      read('get_network_impact', () => readNetworkImpact(database, incidentId ?? null)),
  );
}

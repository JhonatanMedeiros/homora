import { registerMcpTool } from '../../core/mcp-registry.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { desc, lt } from 'drizzle-orm';
import { alertDecisions, syncDatabase } from '@homora/db';
import type { McpToolContext } from '../agents/index.js';

/** A bounded projection: never return event payloads, channel details or silence reasons. */
export function registerMcpAlertTools(
  server: McpServer,
  context: Pick<McpToolContext, 'database' | 'authorize' | 'unauthorized' | 'failed' | 'result'>,
) {
  const { database, authorize, unauthorized, failed, result } = context;
  registerMcpTool(
    server,
    'list_alert_decisions',
    {
      scopes: ['incidents:read'],
      description:
        'Lists sanitized alert routing decisions; outcomes do not establish delivery or causation.',
      inputSchema: {
        before: z.number().int().safe().positive().optional(),
        limit: z.number().int().min(1).max(100).optional(),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    },
    ({ before, limit = 50 }) => {
      if (!authorize('incidents:read')) return unauthorized();
      try {
        const rows = syncDatabase(database)
          .select({
            id: alertDecisions.id,
            eventType: alertDecisions.eventType,
            severity: alertDecisions.severity,
            monitorId: alertDecisions.monitorId,
            outcome: alertDecisions.outcome,
            createdAt: alertDecisions.createdAt,
          })
          .from(alertDecisions)
          .where(before === undefined ? undefined : lt(alertDecisions.id, before))
          .orderBy(desc(alertDecisions.id))
          .limit(limit + 1)
          .all();
        return result({
          decisions: rows.slice(0, limit),
          nextBefore: rows.length > limit ? rows[limit - 1].id : null,
        });
      } catch (error) {
        return failed(error);
      }
    },
  );
}

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { INCIDENT_MESSAGE_MAX, INCIDENT_PHASES } from '@homora/shared';
import type { McpToolContext } from './tool-context.js';

/** Whether a proposed incident note or report asks to appear on the public status page. */
export const publishes = (change: unknown) =>
  (change as { isPublic?: unknown } | null | undefined)?.isPublic === true;

/** An agent proposes opening an incident by hand; approval notifies the channels (ADR 0048). */
export function registerMcpIncidentReportTool(
  server: McpServer,
  {
    proposalService,
    authorize,
    unauthorized,
    failed,
    result,
  }: Pick<McpToolContext, 'proposalService' | 'authorize' | 'unauthorized' | 'failed' | 'result'>,
) {
  server.registerTool(
    'propose_incident_report',
    {
      description:
        "Proposes opening an incident by hand on a card or probe, with its first note, for something the checks do not see (an ISP outage, planned work running long). Once approved it notifies the configured channels, like a person's report. One reported incident may be open per monitor. Private unless isPublic is true, which needs public-status:propose.",
      // Advertised flat; managed-proposals.ts re-validates (trimming, control characters) on every call.
      inputSchema: z
        .object({
          serviceId: z.number().int().positive(),
          phase: z.enum(INCIDENT_PHASES).exclude(['resolved']),
          message: z.string().min(1).max(INCIDENT_MESSAGE_MAX),
          isPublic: z.boolean().optional(),
        })
        .strict(),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    (change) => {
      const author = authorize('incidents:report');
      if (!author || (publishes(change) && authorize('public-status:propose') !== author))
        return unauthorized();
      try {
        return result(proposalService.proposeManaged(author, { kind: 'incident-report', change }));
      } catch (error) {
        return failed(error);
      }
    },
  );
}

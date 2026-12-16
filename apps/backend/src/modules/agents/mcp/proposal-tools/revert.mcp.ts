import { registerMcpTool } from '../../../../core/mcp-registry.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { RevertError } from '../../proposals/index.js';
import { proposalScopeOf } from './proposal-scopes.js';
import { PROPOSAL_SCOPES } from '../identity.js';
import type { McpToolContext } from '../tool-context.js';

/** Proposes undoing an approved proposal; the inverse is computed by Homora (ADR 0048). */
export function registerMcpRevertTool(
  server: McpServer,
  {
    proposalService,
    authorize,
    unauthorized,
    failed,
    result,
  }: Pick<McpToolContext, 'proposalService' | 'authorize' | 'unauthorized' | 'failed' | 'result'>,
) {
  registerMcpTool(
    server,
    'propose_revert',
    {
      scopes: { anyOf: PROPOSAL_SCOPES },
      description:
        'Proposes undoing an approved proposal (id from list_proposals), for human review. Homora computes the exact inverse; it needs the scope the original change needed. Answers revert-unsupported for changes without an exact inverse (deletions, connections, agents, incidents, widget configuration, maintenance) and revert-superseded when someone changed the same thing since.',
      inputSchema: { proposalId: z.string().regex(/^[a-f0-9]{32}$/u) },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    ({ proposalId }) => {
      try {
        const inverse = proposalService.revertInverse(proposalId);
        const scope = proposalScopeOf(inverse.kind, inverse.change);
        const author = scope ? authorize(scope) : null;
        if (!author) return unauthorized();
        return result(proposalService.proposeRevert(author, proposalId));
      } catch (error) {
        if (error instanceof RevertError)
          return {
            content: [{ type: 'text' as const, text: JSON.stringify({ code: error.code }) }],
            isError: true as const,
          };
        return failed(error);
      }
    },
  );
}

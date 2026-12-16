import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AGENT_SCOPES } from '@homora/contracts';
import type { McpRuntimeContext } from './tool-context.js';
import { accessGranted, declaredTools, registerMcpTool } from '../../../core/mcp-registry.js';

export function registerMcpCapabilitiesTool(
  server: McpServer,
  context: Pick<
    McpRuntimeContext,
    'authorize' | 'unauthorized' | 'result' | 'options' | 'dockerPush' | 'publicStatusEnabled'
  >,
) {
  const { authorize, unauthorized, result, options, dockerPush, publicStatusEnabled } = context;
  const holds = (scope: string) => Boolean(authorize(scope));
  registerMcpTool(
    server,
    'get_homora_capabilities',
    {
      scopes: { anyOf: AGENT_SCOPES },
      title: 'Capacidades',
      description: 'Lista os escopos autorizados e ferramentas disponíveis para esta identidade.',
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    },
    async () => {
      const scopes = AGENT_SCOPES.filter((scope) => authorize(scope));
      if (scopes.length === 0) return unauthorized();
      const remoteSources = dockerPush.countActive();
      // Tools whose runtime configuration is absent are listed but not available.
      const configured: Record<string, boolean> = {
        test_connection: Boolean(options.connections),
        get_integration_status: Boolean(options.connections),
        list_discovery_suggestions: Boolean(options.docker),
        propose_discovered_card: Boolean(options.docker),
      };
      return result({
        scopes,
        discoveryEnabled: Boolean(options.docker) || remoteSources > 0,
        discovery: {
          enabled: Boolean(options.docker) || remoteSources > 0,
          sources: remoteSources + Number(Boolean(options.docker)),
        },
        // Read-only: agents cannot change what is public; that is an administrator decision.
        publicStatusEnabled: publicStatusEnabled(),
        tools: declaredTools(server).map(({ name, access }) => {
          const tool = {
            name,
            requiredScopes: 'anyOf' in access ? access.anyOf : access,
            available: configured[name] !== false && accessGranted(access, holds),
          };
          // Only "any of these" tools say so; the others keep the every-scope shape.
          return 'anyOf' in access ? Object.assign(tool, { match: 'any' }) : tool;
        }),
      });
    },
  );
}

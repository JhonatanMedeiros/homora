import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { z } from 'zod';
import {
  dependencyChangeSchema,
  linkTypeChangeSchema,
  monitorSettingsChangeSchema,
  serviceDefaultsChangeSchema,
  summaryLayoutChangeSchema,
  widgetConfigChangeSchema,
  type ConfigurationChange,
} from '../../proposals/configuration-proposals.js';
import { discoverySchema } from '../../../discovery/index.js';
import type { McpToolContext } from '../tool-context.js';
import { registerMcpTool } from '../../../../core/mcp-registry.js';

type Context = Pick<
  McpToolContext,
  'proposalService' | 'authorize' | 'unauthorized' | 'failed' | 'result'
>;
const proposes = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

/** Scope each configuration kind requires, also used for batch items. */
export const CONFIGURATION_SCOPES: Record<ConfigurationChange['kind'], string> = {
  'monitor-settings': 'monitoring:propose',
  dependency: 'monitoring:propose',
  'widget-config': 'layout:propose',
  'summary-layout': 'layout:propose',
  'link-type': 'settings:propose',
  'service-defaults': 'settings:propose',
};

const TOOLS: {
  name: string;
  kind: ConfigurationChange['kind'];
  description: string;
  schema: z.ZodType;
}[] = [
  {
    name: 'propose_monitor_settings',
    kind: 'monitor-settings',
    description:
      'Propose alert thresholds for a service or probe: failed checks before an incident opens (failureThreshold), successful checks before it recovers (recoveryThreshold), and the latency in ms that counts as degraded (degradedLatencyMs, null turns it off). Requires human review.',
    schema: monitorSettingsChangeSchema,
  },
  {
    name: 'propose_service_dependency',
    kind: 'dependency',
    description:
      'Propose that a service depends on another (op "link") or no longer does ("unlink"), for the service map. A link that would close a cycle is refused. Requires human review.',
    schema: discoverySchema('propose_service_dependency', dependencyChangeSchema),
  },
  {
    name: 'propose_widget_config',
    kind: 'widget-config',
    description:
      "Propose configuration fields for a page widget (id from list_page_widgets). Only the top-level fields given are replaced; the result is validated by the widget's own definition, as the widget editor does. Requires human review.",
    schema: widgetConfigChangeSchema,
  },
  {
    name: 'propose_summary_layout',
    kind: 'summary-layout',
    description:
      "Propose how a page's existing widgets are arranged in its Summary, for desktop (widgetId, width, height) and phone (widgetId). Pass the revision from the current layout; 0 when the page was never arranged. Requires human review.",
    schema: summaryLayoutChangeSchema,
  },
  {
    name: 'propose_link_type',
    kind: 'link-type',
    description:
      'Propose creating, renaming, recoloring or deleting a card link type. Deleting keeps the links, without a type. Requires human review.',
    schema: discoverySchema('propose_link_type', linkTypeChangeSchema),
  },
  {
    name: 'propose_service_defaults',
    kind: 'service-defaults',
    description:
      'Propose whether new cards may monitor private network addresses by default. This widens what Homora reaches and is always reviewed by a person.',
    schema: serviceDefaultsChangeSchema,
  },
];

/** Proposals for monitoring, layout and settings changes that only a person could make before. */
export function registerMcpConfigurationProposalTools(server: McpServer, context: Context) {
  const { proposalService, authorize, unauthorized, failed, result } = context;
  for (const { name, kind, description, schema } of TOOLS) {
    const shape = (schema as z.ZodObject).shape;
    registerMcpTool(
      server,
      name,
      {
        scopes: [CONFIGURATION_SCOPES[kind]],
        description,
        inputSchema: shape,
        annotations: proposes,
      },
      (change: unknown) => {
        const author = authorize(CONFIGURATION_SCOPES[kind]);
        if (!author) return unauthorized();
        try {
          return result(proposalService.proposeManaged(author, { kind, change }));
        } catch (error) {
          return failed(error);
        }
      },
    );
  }
}

export const CONFIGURATION_TOOLS = TOOLS.map(({ name, kind }) => ({
  name,
  scope: CONFIGURATION_SCOPES[kind],
}));

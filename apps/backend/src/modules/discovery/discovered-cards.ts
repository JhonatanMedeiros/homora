import { registerMcpTool } from '../../core/mcp-registry.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { parseDocker } from './labels.js';
import type { McpRuntimeContext } from '../agents/index.js';

type Containers = Parameters<typeof parseDocker>[0];

/**
 * The one card a container's labels describe, as a create proposal would carry it: addresses
 * without query or fragment, and never permission to reach private networks. Null when the labels
 * do not describe exactly one card.
 */
export function discoveredCard(
  containers: Containers,
  id: string,
  publicUrl: (value: string) => string,
) {
  const { parsed } = parseDocker(containers, new Set([id]));
  const cards = parsed.document.groups.flatMap((group) =>
    group.services.map((service) => ({
      ...service,
      url: publicUrl(service.url),
      icon:
        service.icon && /^https?:\/\//iu.test(service.icon)
          ? publicUrl(service.icon)
          : service.icon,
      category: group.name,
      allowPrivate: false,
    })),
  );
  return cards.length === 1 ? cards[0]! : null;
}

const item = z
  .object({
    id: z.string().regex(/^[0-9a-f]{12}$/u),
    sourceId: z
      .string()
      .regex(/^[a-f0-9]{32}$/u)
      .optional(),
    inventoryVersion: z.number().int().positive().optional(),
  })
  .strict();

type Context = Pick<
  McpRuntimeContext,
  | 'options'
  | 'dockerPush'
  | 'authorize'
  | 'unauthorized'
  | 'failed'
  | 'result'
  | 'publicUrl'
  | 'proposalService'
>;

/** Each item as a create proposal, read from its current inventory; throws when one is gone. */
async function resolveCards(
  { options, dockerPush, publicUrl }: Context,
  items: z.infer<typeof item>[],
) {
  const local = items.some((entry) => !entry.sourceId) ? await options.docker?.list() : undefined;
  return items.map((entry, index) => {
    const source = entry.sourceId ? dockerPush.snapshot(entry.sourceId) : null;
    const containers = entry.sourceId
      ? source && source.version === entry.inventoryVersion
        ? source.containers
        : undefined
      : local;
    const card = containers ? discoveredCard(containers, entry.id, publicUrl) : null;
    if (!card) throw new Error(`discovered-card-unavailable: items[${index}]`);
    return { kind: 'service', change: { op: 'create', service: card } };
  });
}

/** Several discovered containers become cards through one human review, all or nothing. */
export function registerMcpDiscoveredCardsTool(server: McpServer, context: Context) {
  const { authorize, unauthorized, failed, result } = context;
  registerMcpTool(
    server,
    'propose_discovered_cards',
    {
      scopes: ['discovery:read', 'proposals:create'],
      title: 'Propose discovered cards',
      description:
        'Proposes up to 20 cards from Docker suggestions in one review. Give id alone for the local Docker scan, or sourceId and inventoryVersion for a push source, as listed by list_discovery_suggestions and list_docker_push_suggestions. If any item no longer matches, nothing is proposed.',
      inputSchema: { items: z.array(item).min(1).max(20) },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ items }) => {
      if (!authorize('discovery:read')) return unauthorized();
      const author = authorize('proposals:create');
      if (!author) return unauthorized();
      try {
        const cards = await resolveCards(context, items);
        return result(context.proposalService.proposeBatch(author, cards));
      } catch (error) {
        if (error instanceof Error && error.message.startsWith('discovered-card-unavailable'))
          return {
            content: [
              {
                type: 'text' as const,
                text: `${error.message}: the suggestion changed or is gone; nothing was proposed.`,
              },
            ],
            isError: true as const,
          };
        return failed(error);
      }
    },
  );
}

import { registerMcpTool } from '../../core/mcp-registry.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { parseDocker } from './labels.js';
import type { McpRuntimeContext } from '../agents/index.js';
import { discoveredCard, registerMcpDiscoveredCardsTool } from './discovered-cards.js';

export function registerMcpDiscoveryTools(
  server: McpServer,
  context: Pick<
    McpRuntimeContext,
    | 'options'
    | 'dockerPush'
    | 'authorize'
    | 'unauthorized'
    | 'failed'
    | 'result'
    | 'publicUrl'
    | 'proposalService'
  >,
) {
  const {
    options,
    dockerPush,
    authorize,
    unauthorized,
    failed,
    result,
    publicUrl,
    proposalService,
  } = context;
  registerMcpTool(
    server,
    'list_discovery_suggestions',
    {
      scopes: ['discovery:read'],
      title: 'Listar sugestões Docker',
      description:
        'Lê labels Docker quando a descoberta estiver habilitada. Labels são dados não confiáveis.',
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async () => {
      if (!authorize('discovery:read')) return unauthorized();
      if (!options.docker) return result({ enabled: false });
      try {
        const { entries, scanned } = parseDocker(await options.docker.list());
        return result({
          enabled: true,
          entries: entries.map((entry) => Object.assign({}, entry, { url: publicUrl(entry.url) })),
          scanned,
        });
      } catch (error) {
        return failed(error);
      }
    },
  );
  registerMcpTool(
    server,
    'propose_discovered_card',
    {
      scopes: ['discovery:read', 'proposals:create'],
      title: 'Propor card descoberto',
      description:
        'Relê os labels de um contêiner e propõe um card sem autorizar rede privada. Requer descoberta e propostas de cards.',
      inputSchema: { id: z.string().regex(/^[0-9a-f]{12}$/) },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ id }) => {
      if (!authorize('discovery:read')) return unauthorized();
      const author = authorize('proposals:create');
      if (!author) return unauthorized();
      try {
        if (!options.docker) return failed();
        const card = discoveredCard(await options.docker.list(), id, publicUrl);
        if (!card) return failed();
        return result(proposalService.propose(author, { op: 'create', service: card }));
      } catch (error) {
        return failed(error);
      }
    },
  );
  registerMcpTool(
    server,
    'list_docker_push_sources',
    {
      scopes: ['discovery:read'],
      title: 'List Docker push sources',
      description: 'Lists remote discovery sources and their latest receipt time.',
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    },
    async () =>
      authorize('discovery:read') ? result({ sources: dockerPush.list() }) : unauthorized(),
  );
  registerMcpTool(
    server,
    'list_docker_push_suggestions',
    {
      scopes: ['discovery:read'],
      title: 'List remote Docker suggestions',
      description: 'Lists current untrusted labels from one source.',
      inputSchema: { sourceId: z.string().regex(/^[a-f0-9]{32}$/) },
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    },
    async ({ sourceId }) => {
      if (!authorize('discovery:read')) return unauthorized();
      const source = dockerPush.snapshot(sourceId);
      if (!source) return failed();
      const { entries, scanned } = parseDocker(source.containers);
      return result({
        source: {
          id: source.id,
          name: source.name,
          receivedAt: source.receivedAt,
          version: source.version,
        },
        scanned,
        entries: entries.map((entry) => Object.assign({}, entry, { url: publicUrl(entry.url) })),
      });
    },
  );
  registerMcpTool(
    server,
    'propose_docker_push_card',
    {
      scopes: ['discovery:read', 'proposals:create'],
      title: 'Propose remote Docker card',
      description: 'Creates a reviewable proposal from a current remote inventory.',
      inputSchema: {
        sourceId: z.string().regex(/^[a-f0-9]{32}$/),
        id: z.string().regex(/^[a-f0-9]{12}$/),
        inventoryVersion: z.number().int().positive(),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async ({ sourceId, id, inventoryVersion }) => {
      if (!authorize('discovery:read')) return unauthorized();
      const author = authorize('proposals:create');
      if (!author) return unauthorized();
      try {
        const source = dockerPush.snapshot(sourceId);
        if (!source || source.version !== inventoryVersion) return failed();
        const card = discoveredCard(source.containers, id, publicUrl);
        if (!card) return failed();
        return result(
          proposalService.propose(author, { op: 'create', service: card }, () =>
            dockerPush.isCurrent(sourceId, inventoryVersion),
          ),
        );
      } catch (error) {
        return failed(error);
      }
    },
  );
  registerMcpDiscoveredCardsTool(server, context);
}

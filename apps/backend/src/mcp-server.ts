import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { loadConfig } from './config.js';
import { createVault } from './core/vault.js';
import { createMcp } from './modules/agents/index.js';
import { createIntegrationConnections } from './modules/integrations/index.js';
import { createDockerSource } from './modules/discovery/index.js';
const config = loadConfig();
const storage = createDatabase(config.databasePath);
const vault = createVault(config.databasePath);
const server = createMcp(getSqliteHandle(storage.db), {
  connections: createIntegrationConnections(storage.db, vault),
  docker: config.dockerHost ? createDockerSource(config.dockerHost) : undefined,
  toolSurface: config.mcpToolSurface,
});
await server.connect(new StdioServerTransport());

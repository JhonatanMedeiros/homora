import type { FastifyInstance } from 'fastify';
import { createTransferRegistry, type TransferSection } from '../../core/transfer-registry.js';
import { registerConfigTransferRoutes } from './config-transfer.routes.js';
import { registerHostSuggestionRoutes } from './host-suggestions.routes.js';
import { registerResourceLinkRoutes } from './resource-links.routes.js';
import { createServiceAttention } from './service-attention.js';
import { registerServiceConfigurationRoutes } from './service-configuration.routes.js';
import { registerServiceDependencyRoutes } from './service-dependencies.routes.js';
import { registerServiceLinkTypeRoutes } from './service-link-types.routes.js';
import { registerServiceTagRoutes } from './service-tags.routes.js';

type ConfigurationRoutes = Parameters<typeof registerServiceConfigurationRoutes>;
type ExportedSettings = ReturnType<NonNullable<Parameters<typeof registerConfigTransferRoutes>[3]>>;

export type ServicesModuleDependencies = {
  sqlite: Parameters<typeof registerResourceLinkRoutes>[1];
  auth: ConfigurationRoutes[5];
  audit: ConfigurationRoutes[6];
  configuration: ConfigurationRoutes[1];
  serviceMonitor: ConfigurationRoutes[2];
  observations: ConfigurationRoutes[3];
  publicStatus: ConfigurationRoutes[4];
  measurement: ConfigurationRoutes[8];
  tagStore: Parameters<typeof registerServiceTagRoutes>[1];
  connections: Parameters<typeof registerHostSuggestionRoutes>[2];
  developmentMocks: boolean;
  /** Instance settings other modules contribute to a configuration export. */
  exportedSettings: readonly TransferSection<ExportedSettings>[];
  capacityTransfer: Parameters<typeof registerConfigTransferRoutes>[4];
  runbookTransfer: Parameters<typeof registerConfigTransferRoutes>[5];
  inventoryTransfer: Parameters<typeof registerConfigTransferRoutes>[6];
};

/** Cards, groups, tags, links, dependencies and configuration import and export. */
export function registerServicesModule(app: FastifyInstance, deps: ServicesModuleDependencies) {
  const { sqlite, auth, audit, configuration, serviceMonitor } = deps;
  registerServiceTagRoutes(app, deps.tagStore);
  registerServiceConfigurationRoutes(
    app,
    configuration,
    serviceMonitor,
    deps.observations,
    deps.publicStatus,
    auth,
    audit,
    createServiceAttention(sqlite),
    deps.measurement,
  );
  registerServiceLinkTypeRoutes(app, configuration);
  registerHostSuggestionRoutes(app, sqlite, deps.connections, configuration, deps.developmentMocks);
  registerServiceDependencyRoutes(app, sqlite, auth, audit);
  registerResourceLinkRoutes(app, sqlite, auth, audit);
  const transfer = createTransferRegistry<ExportedSettings>();
  for (const section of deps.exportedSettings) transfer.register(section);
  registerConfigTransferRoutes(
    app,
    configuration,
    serviceMonitor,
    transfer.read,
    deps.capacityTransfer,
    deps.runbookTransfer,
    deps.inventoryTransfer,
  );
}

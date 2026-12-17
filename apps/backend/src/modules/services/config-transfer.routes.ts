import type { FastifyInstance } from 'fastify';
import { configTransfer } from '@homora/contracts';
import { fitsTransfer, MAX_TRANSFER_BODY_BYTES } from '@homora/shared';
import type { createInventoryTransfer } from '../inventory/index.js';
import type { createRunbookTransfer, KnowledgeWriter } from '../knowledge/index.js';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { createServiceMonitor } from '../monitoring/index.js';
import type { createCapacityTransfer } from '../capacity/index.js';
import type { createServiceConfiguration } from './service-configuration.js';
import { parseBySource, serializeConfiguration, type ExportedSettings } from './transfer/index.js';

type Configuration = ReturnType<typeof createServiceConfiguration>;
type Monitor = ReturnType<typeof createServiceMonitor>;
const transferLimit = { bodyLimit: MAX_TRANSFER_BODY_BYTES };

/** Runbooks travel with the configuration only when asked for, under the signed-in person. */
export type RunbookTransfer = {
  transfer: ReturnType<typeof createRunbookTransfer>;
  writer: KnowledgeWriter;
};

type Parsed = ReturnType<typeof parseBySource>;
type Plan = ReturnType<Configuration['previewImport']>['plan'];

/** The services and heartbeats the same file is still to add. */
const incomingMonitors = (plan: Plan) => [
  ...plan.services.filter((service) => service.status === 'new'),
  ...(plan.heartbeats ?? []).filter((heartbeat) => heartbeat.status === 'new'),
];

/** The physical inventory, written to a file only when asked for. */
export type InventoryTransfer = ReturnType<typeof createInventoryTransfer>;

function registerExport(
  app: FastifyInstance,
  configuration: Configuration,
  exportSettings: () => ExportedSettings,
  inventory?: InventoryTransfer,
) {
  const build = (query: { format?: string; runbooks?: string; inventory?: string }) => {
    const format = query.format === 'json' ? 'json' : 'yaml';
    const { groups, services, pages, widgets, summaryLayouts } = configuration.exportData();
    const { runbooks, ...settings } = exportSettings();
    const withInventory = query.inventory === 'true';
    const file = serializeConfiguration(groups, services, format, {
      pages,
      widgets,
      summaryLayouts,
      ...settings,
      ...(query.runbooks === 'true' ? { runbooks } : {}),
      ...(withInventory ? { inventory: inventory?.read() } : {}),
    });
    return { format, file, withInventory };
  };
  registerRoute(app, configTransfer.export, ({ query, reply }) => {
    const { format, file, withInventory } = build(query);
    // A file an import would refuse is not handed out as a copy of the inventory.
    if (withInventory && !fitsTransfer(file))
      return reply.code(413).send(errorBody('inventory-too-large'));
    return reply
      .header('Content-Type', format === 'json' ? 'application/json' : 'application/yaml')
      .header('Content-Disposition', `attachment; filename="homora-config.${format}"`)
      .send(file);
  });
  // Lets the screen warn before a download that Homora itself could not import again.
  registerRoute(app, configTransfer.exportSize, ({ query }) => {
    const { file } = build(query);
    return { bytes: Buffer.byteLength(file), reimportable: fitsTransfer(file) };
  });
}
/** Export and import of services and groups. No secrets or connections enter the file. */
export function registerConfigTransferRoutes(
  app: FastifyInstance,
  configuration: Configuration,
  monitor: Monitor,
  /** Instance settings the modules contribute to an export (see `core/transfer-registry.ts`). */
  exportSettings: () => ExportedSettings = () => ({}),
  capacityTransfer?: ReturnType<typeof createCapacityTransfer>,
  runbooks?: RunbookTransfer,
  inventory?: InventoryTransfer,
) {
  // Runbooks are read only for the export that asks for them.
  registerExport(
    app,
    configuration,
    () => ({ ...exportSettings(), runbooks: runbooks?.transfer.read() }),
    inventory,
  );
  registerRoute(
    app,
    configTransfer.preview,
    ({ body }) => {
      const parsed = parseBySource(body.source ?? 'homora', body.content);
      const preview = configuration.previewImport(parsed, body.pageId);
      const capacity = capacityTransfer?.inspect(parsed.document.capacity ?? []);
      const issues = capacity?.issues ?? [];
      if (capacity?.accepted.length) preview.plan.summary.newCapacity = capacity.accepted.length;
      preview.plan.issues.push(...issues);
      preview.plan.summary.warnings += issues.length;
      runbooks?.transfer.report(preview.plan, {
        items: parsed.document.runbooks ?? [],
        incoming: incomingMonitors(preview.plan),
      });
      inventory?.report(preview.plan, {
        section: parsed.document.inventory,
        incoming: incomingMonitors(preview.plan),
      });
      return preview;
    },
    transferLimit,
  );
  registerApply(app, { configuration, monitor, capacityTransfer, runbooks, inventory });
}

type Destinations = {
  configuration: Configuration;
  monitor: Monitor;
  capacityTransfer?: ReturnType<typeof createCapacityTransfer>;
  runbooks?: RunbookTransfer;
  inventory?: InventoryTransfer;
};

type ApplyOptions = Parameters<Configuration['applyImport']>[1] & {
  copyRunbooks?: boolean;
  copyInventory?: string[];
};

/** The whole file in one transaction. Cards come first so runbooks can find their monitors. */
function applyFile(
  { configuration, capacityTransfer, runbooks, inventory }: Destinations,
  parsed: Parsed,
  { copyRunbooks, copyInventory, ...options }: ApplyOptions,
  author: string,
) {
  const apply = () => {
    const value = configuration.applyImport(parsed, options);
    if (value.status !== 'applied') return { ...value, runbooksCreated: 0, inventoryCreated: 0 };
    const capacity = capacityTransfer?.apply(parsed.document.capacity ?? [], Date.now());
    const issues = capacity?.issues ?? [];
    value.plan.issues.push(...issues);
    value.plan.summary.warnings += issues.length;
    if (capacity?.added) value.plan.summary.newCapacity = capacity.added;
    const input = { items: parsed.document.runbooks ?? [], copy: copyRunbooks === true };
    runbooks?.transfer.report(value.plan, input);
    const records = { section: parsed.document.inventory, copy: copyInventory };
    inventory?.report(value.plan, records);
    const runbooksCreated = runbooks?.transfer.apply(input, author) ?? 0;
    const inventoryCreated = inventory?.apply(records) ?? 0;
    // Anything the import wrote makes an older preview of the same file out of date.
    if ((capacity?.added ?? 0) + runbooksCreated + inventoryCreated > 0)
      configuration.touchVersion();
    return { ...value, runbooksCreated, inventoryCreated };
  };
  const inCapacity = () => (capacityTransfer ? capacityTransfer.transaction(apply) : apply());
  return runbooks ? runbooks.transfer.transaction(inCapacity) : inCapacity();
}

function registerApply(app: FastifyInstance, destinations: Destinations) {
  registerRoute(
    app,
    configTransfer.apply,
    async ({ body, request, reply }) => {
      const parsed = parseBySource(body.source ?? 'homora', body.content);
      const writer = await destinations.runbooks?.writer(request);
      const result = applyFile(
        destinations,
        parsed,
        {
          keepPrivate: body.keepPrivate === true,
          pageId: body.pageId,
          expectedVersion: body.expectedVersion,
          copyRunbooks: body.copyRunbooks,
          copyInventory: body.copyInventory,
        },
        writer?.actor ?? 'user:unknown',
      );
      if (result.status === 'stale') return reply.code(409).send(errorBody('config-changed'));
      if (result.runbooksCreated)
        writer?.record('knowledge-import', `runbooks:${result.runbooksCreated}`);
      if (result.inventoryCreated)
        writer?.record('inventory-import', `entries:${result.inventoryCreated}`);
      void destinations.monitor.invalidate();
      return {
        created: result.created,
        widgetsCreated: result.widgetsCreated,
        ...(result.heartbeatsCreated ? { heartbeatsCreated: result.heartbeatsCreated } : {}),
        ...(result.runbooksCreated ? { runbooksCreated: result.runbooksCreated } : {}),
        ...(result.inventoryCreated ? { inventoryCreated: result.inventoryCreated } : {}),
        plan: result.plan,
      };
    },
    transferLimit,
  );
}

import type { FastifyInstance } from 'fastify';
import { configTransfer } from '@homora/contracts';
import { fitsTransfer, MAX_TRANSFER_BODY_BYTES } from '@homora/shared';
import type { createInventoryTransfer } from '../inventory/index.js';
import type { createRunbookTransfer, KnowledgeWriter } from '../knowledge/index.js';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { createServiceMonitor } from '../monitoring/index.js';
import type { createCapacityTransfer } from '../capacity/index.js';
import type { createServiceConfiguration } from './service-configuration.js';
import {
  buildConfigurationDocument,
  parseBySource,
  renderConfiguration,
  shareableCopy,
  SimulationInputError,
  simulateMigration,
  type ExportedSettings,
  type ShareOptions,
} from './transfer/index.js';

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

type ExportQuery = {
  format?: string;
  runbooks?: string;
  inventory?: string;
  share?: string;
  hideHosts?: string;
  removeText?: string;
  omit?: string;
};

const SECTIONS = ['widgets', 'css', 'monitoring'] as const;
const shareOptions = (query: ExportQuery): ShareOptions => ({
  hideHosts: query.hideHosts === 'true',
  removeText: query.removeText === 'true',
  omit: SECTIONS.filter((section) => (query.omit ?? '').split(',').includes(section)),
});

/** The private copy this installation would hand out: no runbooks, inventory or credentials. */
function exportFile(configuration: Configuration, settings: () => ExportedSettings) {
  const { groups, services, pages, widgets, summaryLayouts } = configuration.exportData();
  const { runbooks: _runbooks, ...rest } = settings();
  return renderConfiguration(
    buildConfigurationDocument(groups, services, { pages, widgets, summaryLayouts, ...rest }),
    'json',
  );
}

function registerExport(
  app: FastifyInstance,
  configuration: Configuration,
  exportSettings: (withRunbooks: boolean) => ExportedSettings,
  inventory?: InventoryTransfer,
) {
  // One builder for the download, its size and the review of a shared copy, so they cannot differ.
  const build = (query: ExportQuery) => {
    const format = query.format === 'json' ? 'json' : 'yaml';
    const sharing = query.share === 'true';
    const { groups, services, pages, widgets, summaryLayouts } = configuration.exportData();
    const { runbooks, ...settings } = exportSettings(!sharing && query.runbooks === 'true');
    const withInventory = !sharing && query.inventory === 'true';
    const document = buildConfigurationDocument(groups, services, {
      pages,
      widgets,
      summaryLayouts,
      ...settings,
      ...(!sharing && query.runbooks === 'true' ? { runbooks } : {}),
      ...(withInventory ? { inventory: inventory?.read() } : {}),
    });
    const shared = sharing ? shareableCopy(document, shareOptions(query)) : null;
    const file = renderConfiguration(shared?.document ?? document, format);
    return { format, file, withInventory, report: shared?.report ?? null };
  };
  registerRoute(app, configTransfer.export, ({ query, reply }) => {
    const { format, file, withInventory } = build(query);
    // A file an import would refuse is not handed out as a copy of the inventory.
    if (withInventory && !fitsTransfer(file))
      return reply.code(413).send(errorBody('inventory-too-large'));
    return reply
      .header('Content-Type', format === 'json' ? 'application/json' : 'application/yaml')
      .header(
        'Content-Disposition',
        `attachment; filename="homora-${query.share === 'true' ? 'shared-copy' : 'config'}.${format}"`,
      )
      .send(file);
  });
  // Lets the screen warn before a download that Homora itself could not import again.
  registerRoute(app, configTransfer.exportSize, ({ query }) => {
    const { file } = build(query);
    return { bytes: Buffer.byteLength(file), reimportable: fitsTransfer(file) };
  });
  registerRoute(
    app,
    configTransfer.shareReview,
    ({ query, reply }) =>
      build({ ...query, share: 'true' }).report ??
      reply.code(500).send(errorBody('internal-error')),
  );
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
    (withRunbooks) => ({
      ...exportSettings(),
      ...(withRunbooks ? { runbooks: runbooks?.transfer.read() } : {}),
    }),
    inventory,
  );
  // Plans this installation's own export into a destination and writes nothing anywhere.
  registerRoute(
    app,
    configTransfer.simulate,
    ({ body, reply }) => {
      const file = exportFile(configuration, exportSettings);
      if (body.destination === 'file' && !body.content)
        return reply.code(400).send(errorBody('invalid-data'));
      try {
        return simulateMigration(
          file,
          body.destination === 'file'
            ? { kind: 'file', content: body.content ?? '' }
            : { kind: 'empty' },
        );
      } catch (error) {
        if (error instanceof SimulationInputError)
          return reply.code(400).send(errorBody('invalid-data'));
        throw error;
      }
    },
    transferLimit,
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

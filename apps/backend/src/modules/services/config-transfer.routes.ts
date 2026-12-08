import type { FastifyInstance } from 'fastify';
import { configTransfer } from '@homora/contracts';
import { MAX_TRANSFER_CHARS } from '@homora/shared';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { createServiceMonitor } from '../monitoring/index.js';
import type { createCapacityTransfer } from '../capacity/index.js';
import type { createServiceConfiguration } from './service-configuration.js';
import { parseBySource, serializeConfiguration, type ExportedSettings } from './transfer/index.js';

type Configuration = ReturnType<typeof createServiceConfiguration>;
type Monitor = ReturnType<typeof createServiceMonitor>;
const transferLimit = { bodyLimit: MAX_TRANSFER_CHARS + 1024 };

function registerExport(
  app: FastifyInstance,
  configuration: Configuration,
  exportSettings: () => ExportedSettings,
) {
  registerRoute(app, configTransfer.export, ({ query, reply }) => {
    const format = query.format === 'json' ? 'json' : 'yaml';
    const { groups, services, pages, widgets, summaryLayouts } = configuration.exportData();
    return reply
      .header('Content-Type', format === 'json' ? 'application/json' : 'application/yaml')
      .header('Content-Disposition', `attachment; filename="homora-config.${format}"`)
      .send(
        serializeConfiguration(groups, services, format, {
          pages,
          widgets,
          summaryLayouts,
          ...exportSettings(),
        }),
      );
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
) {
  registerExport(app, configuration, exportSettings);
  registerRoute(
    app,
    configTransfer.preview,
    ({ body }) => {
      const parsed = parseBySource(body.source ?? 'homora', body.content);
      const preview = configuration.previewImport(parsed);
      const issues = capacityTransfer?.inspect(parsed.document.capacity ?? []).issues ?? [];
      preview.plan.issues.push(...issues);
      preview.plan.summary.warnings += issues.length;
      return preview;
    },
    transferLimit,
  );
  registerRoute(
    app,
    configTransfer.apply,
    ({ body, reply }) => {
      const parsed = parseBySource(body.source ?? 'homora', body.content);
      const apply = () => {
        const value = configuration.applyImport(parsed, {
          keepPrivate: body.keepPrivate === true,
          pageId: body.pageId,
          expectedVersion: body.expectedVersion,
        });
        if (value.status === 'applied' && capacityTransfer) {
          const issues = capacityTransfer.apply(parsed.document.capacity ?? [], Date.now());
          value.plan.issues.push(...issues);
          value.plan.summary.warnings += issues.length;
        }
        return value;
      };
      const result = capacityTransfer ? capacityTransfer.transaction(apply) : apply();
      if (result.status === 'stale') return reply.code(409).send(errorBody('config-changed'));
      void monitor.invalidate();
      return {
        created: result.created,
        widgetsCreated: result.widgetsCreated,
        ...(result.heartbeatsCreated ? { heartbeatsCreated: result.heartbeatsCreated } : {}),
        plan: result.plan,
      };
    },
    transferLimit,
  );
}

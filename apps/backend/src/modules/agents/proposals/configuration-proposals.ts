import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { defineProposalHandler } from '../../../core/proposals-engine.js';
import { LINK_COLORS, LINK_TYPE_NAME_MAX } from '@homora/shared';
import { createIncidentStore, monitorSettingsSchema } from '../../monitoring/index.js';
import { checkPageWidget, createPageWidgetStore, createSummaryLayouts } from '../../pages/index.js';
import {
  createServiceConfiguration,
  createServiceDependencies,
  createServiceLinkConfiguration,
} from '../../services/index.js';

const id = z.number().int().safe().positive();

export const monitorSettingsChangeSchema = z
  .object({ serviceId: id, ...monitorSettingsSchema.shape })
  .strict();
export const dependencyChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('link'), serviceId: id, dependsOnId: id }).strict(),
  z.object({ op: z.literal('unlink'), serviceId: id, dependsOnId: id }).strict(),
]);
/**
 * Top-level configuration fields to replace on one page tile. The server merges them over the
 * stored configuration, so an agent never needs to read values it should not see (private feed or
 * calendar addresses); the result is validated by the widget definition at approval.
 */
export const widgetConfigChangeSchema = z
  .object({ id, config: z.record(z.string(), z.unknown()) })
  .strict();
/** Arranges the widgets already on a page; adding or removing tiles goes through widget proposals. */
export const summaryLayoutChangeSchema = z
  .object({
    pageId: id,
    revision: z.number().int().safe().min(0),
    desktop: z.unknown(),
    phone: z.unknown(),
  })
  .strict();
const linkTypeName = z.string().max(LINK_TYPE_NAME_MAX * 4);
export const linkTypeChangeSchema = z.discriminatedUnion('op', [
  z.object({ op: z.literal('create'), name: linkTypeName, color: z.enum(LINK_COLORS) }).strict(),
  z
    .object({
      op: z.literal('update'),
      id,
      name: linkTypeName.optional(),
      color: z.enum(LINK_COLORS).optional(),
    })
    .strict(),
  z.object({ op: z.literal('delete'), id }).strict(),
]);
/** Whether new cards may monitor private addresses: widening what Homora reaches, always reviewed. */
export const serviceDefaultsChangeSchema = z.object({ allowPrivate: z.boolean() }).strict();

export const configurationChangeOptions = [
  z.object({ kind: z.literal('monitor-settings'), change: monitorSettingsChangeSchema }).strict(),
  z.object({ kind: z.literal('dependency'), change: dependencyChangeSchema }).strict(),
  z.object({ kind: z.literal('widget-config'), change: widgetConfigChangeSchema }).strict(),
  z.object({ kind: z.literal('summary-layout'), change: summaryLayoutChangeSchema }).strict(),
  z.object({ kind: z.literal('link-type'), change: linkTypeChangeSchema }).strict(),
  z.object({ kind: z.literal('service-defaults'), change: serviceDefaultsChangeSchema }).strict(),
] as const;
const configurationChangeSchema = z.discriminatedUnion('kind', configurationChangeOptions);
export type ConfigurationChange = z.infer<typeof configurationChangeSchema>;
export const CONFIGURATION_KINDS: readonly string[] = configurationChangeOptions.map(
  (option) => option.shape.kind.value,
);
export const isConfigurationChange = (change: { kind: string }): change is ConfigurationChange =>
  CONFIGURATION_KINDS.includes(change.kind);

/**
 * A configuration kind as a proposal handler: each touches its own rows, and applying it raises the
 * configuration version.
 */
function configurationProposal<const K extends ConfigurationChange['kind'], S extends z.ZodType>(
  kind: K,
  change: S,
) {
  return defineProposalHandler({
    kind,
    change,
    independent: () => true,
    apply: (db, value) =>
      applyConfigurationChange(db, { kind, change: value } as ConfigurationChange) ?? undefined,
  });
}

export const configurationProposals = [
  configurationProposal('monitor-settings', monitorSettingsChangeSchema),
  configurationProposal('dependency', dependencyChangeSchema),
  configurationProposal('widget-config', widgetConfigChangeSchema),
  configurationProposal('summary-layout', summaryLayoutChangeSchema),
  configurationProposal('link-type', linkTypeChangeSchema),
  configurationProposal('service-defaults', serviceDefaultsChangeSchema),
] as const;

/** These run inside the approval transaction, so nested writes use a savepoint. */
function savepoint(sqlite: DatabaseSync) {
  return <T>(work: () => T): T => {
    sqlite.exec('SAVEPOINT configuration_change');
    try {
      const result = work();
      sqlite.exec('RELEASE configuration_change');
      return result;
    } catch (error) {
      sqlite.exec('ROLLBACK TO configuration_change; RELEASE configuration_change');
      throw error;
    }
  };
}

function applyWidgetConfig(db: DatabaseSync, change: z.infer<typeof widgetConfigChangeSchema>) {
  const store = createPageWidgetStore(db);
  const { find } = store;
  const current = find(change.id);
  if (!current) throw new Error('widget-not-found');
  if (current.version !== 1) throw new Error('invalid-widget');
  const checked = checkPageWidget(db, {
    pageId: current.pageId,
    type: current.type,
    name: current.name,
    config: { ...(JSON.parse(current.config) as Record<string, unknown>), ...change.config },
    connectionId: current.connectionId,
    size: current.size,
  });
  if (!checked.ok) throw new Error(checked.code);
  store.update(current, checked.value);
}

function applyLinkType(db: DatabaseSync, change: z.infer<typeof linkTypeChangeSchema>) {
  const links = createServiceLinkConfiguration(db, { transaction: savepoint(db) });
  const outcome =
    change.op === 'create'
      ? links.createType(change.name, change.color)
      : change.op === 'update'
        ? links.updateType(change.id, { name: change.name, color: change.color })
        : links.removeType(change.id);
  if (!outcome.ok) throw new Error(outcome.code);
  return 'id' in outcome.value ? outcome.value.id : change.op === 'create' ? undefined : change.id;
}

/** Applies one of these changes inside the caller's write transaction; throws a stable code. */
export function applyConfigurationChange(db: DatabaseSync, input: ConfigurationChange) {
  const { kind, change } = configurationChangeSchema.parse(input);
  if (kind === 'monitor-settings') {
    const incidents = createIncidentStore(db);
    if (!incidents.serviceExists(change.serviceId)) throw new Error('service-not-found');
    const { serviceId, ...settings } = change;
    incidents.setSettings(serviceId, settings);
    return serviceId;
  }
  if (kind === 'dependency') {
    const dependencies = createServiceDependencies(db);
    if (change.op === 'link') dependencies.insert(change.serviceId, change.dependsOnId);
    else if (!dependencies.remove(change.serviceId, change.dependsOnId))
      throw new Error('dependency-not-found');
    return change.serviceId;
  }
  if (kind === 'widget-config') {
    applyWidgetConfig(db, change);
    return change.id;
  }
  if (kind === 'summary-layout') {
    const outcome = createSummaryLayouts(db).apply(change.pageId, change);
    if (!outcome.ok) throw new Error(outcome.code);
    return change.pageId;
  }
  if (kind === 'link-type') return applyLinkType(db, change);
  createServiceConfiguration(db).setNewServicesAllowPrivate(change.allowPrivate);
  return null;
}

/** The rows each change depends on: any difference at approval makes the proposal stale. */
export function configurationBaseState(db: DatabaseSync, { kind, change }: ConfigurationChange) {
  if (kind === 'monitor-settings')
    return db
      .prepare('SELECT * FROM service_monitor_settings WHERE service_id=?')
      .all(change.serviceId);
  // Cycles depend on the whole graph.
  if (kind === 'dependency')
    return db
      .prepare('SELECT service_id,depends_on_id FROM service_dependencies ORDER BY 1,2')
      .all();
  if (kind === 'widget-config')
    return db.prepare('SELECT * FROM page_widgets WHERE id=?').all(change.id);
  if (kind === 'summary-layout')
    return {
      layout: db.prepare('SELECT * FROM summary_layouts WHERE page_id=?').all(change.pageId),
      widgets: db.prepare('SELECT id,size FROM page_widgets WHERE page_id=?').all(change.pageId),
    };
  if (kind === 'link-type') return db.prepare('SELECT * FROM link_types ORDER BY id').all();
  return createServiceConfiguration(db).newServicesAllowPrivate();
}

const serviceNames = (db: DatabaseSync, ids: number[]) =>
  db
    .prepare(
      `SELECT id,name FROM monitors WHERE id IN (${ids.map(() => '?').join(',')}) ORDER BY id`,
    )
    .all(...ids);

/** What the reviewer compares the change with. */
export function configurationBefore(db: DatabaseSync, { kind, change }: ConfigurationChange) {
  if (kind === 'monitor-settings')
    return {
      services: serviceNames(db, [change.serviceId]),
      settings: createIncidentStore(db).settingsOf(change.serviceId),
    };
  if (kind === 'dependency')
    return { services: serviceNames(db, [change.serviceId, change.dependsOnId]) };
  if (kind === 'widget-config') {
    const { find } = createPageWidgetStore(db);
    const widget = find(change.id);
    return {
      widgets: widget
        ? [{ id: widget.id, pageId: widget.pageId, type: widget.type, name: widget.name }]
        : [],
      config: widget ? (JSON.parse(widget.config) as unknown) : null,
    };
  }
  if (kind === 'summary-layout')
    return {
      layout:
        createSummaryLayouts(db)
          .list()
          .find((layout) => layout.pageId === change.pageId) ?? null,
    };
  if (kind === 'link-type')
    return {
      linkTypes:
        change.op === 'create'
          ? []
          : db.prepare('SELECT id,name,color FROM link_types WHERE id=?').all(change.id),
    };
  return { allowPrivate: createServiceConfiguration(db).newServicesAllowPrivate() };
}

/** The audit entry an approval records; where a web route audits the same change, the same action. */
export function configurationAudit({ kind, change }: ConfigurationChange, affectedId?: number) {
  if (kind === 'monitor-settings')
    return {
      action: 'service-monitoring-update',
      detail: `${change.serviceId}:${change.failureThreshold}/${change.recoveryThreshold}/${change.degradedLatencyMs ?? 'off'}`,
    };
  if (kind === 'dependency')
    return {
      action: change.op === 'link' ? 'service-dependency-add' : 'service-dependency-remove',
      detail: `service:${change.serviceId}->${change.dependsOnId}`,
    };
  if (kind === 'widget-config')
    return { action: 'page-widget-update', detail: `widget:${change.id}` };
  if (kind === 'summary-layout')
    return { action: 'summary-layout-update', detail: `page:${change.pageId}` };
  if (kind === 'link-type')
    return { action: `link-type-${change.op}`, detail: `link-type:${affectedId ?? 'new'}` };
  return {
    action: 'service-defaults-update',
    detail: change.allowPrivate ? 'allow-private:on' : 'allow-private:off',
  };
}

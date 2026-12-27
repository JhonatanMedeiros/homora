import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { integrationInstances, syncDatabase } from '@homora/db';
import {
  LEGACY_WIDGET_SOURCES,
  legacyUnavailableMessage,
  resolveWidget,
} from '@homora/integrations';
import { defineProposalHandler } from '../../core/proposals-engine.js';
import { checkPageWidget, createPageWidgetStore } from '../pages/index.js';
import { deleteConnectionRow } from './connections/index.js';
import {
  definitionOf,
  integrationTypeSchema,
  publicBooleanShape,
  publicFieldShape,
} from './integration-fields.js';
import { resolveLegacyConnection } from './legacy-integrations.js';

const id = z.number().int().safe().positive();
const widgetName = z.string().trim().min(1).max(80);

export const widgetChangeSchema = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('create'),
      integrationId: id.optional(),
      source: z.enum(LEGACY_WIDGET_SOURCES).optional(),
      name: widgetName,
      serviceId: id.nullable().optional(),
    })
    .strict()
    .refine((value) => (value.integrationId === undefined) !== (value.source === undefined)),
  z.object({ op: z.literal('link'), id, serviceId: id.nullable() }).strict(),
  z
    .object({
      op: z.literal('move'),
      id,
      pageId: id,
      position: z.number().int().nonnegative().max(199),
    })
    .strict(),
  z.object({ op: z.literal('delete'), id }).strict(),
  /** Places a gallery tile on a page: same validation as the widget gallery, default configuration. */
  z
    .object({
      op: z.literal('page-create'),
      pageId: id,
      type: z.string().min(1).max(80),
      connectionId: id.nullable(),
      name: widgetName,
      position: z.number().int().nonnegative().max(199),
    })
    .strict(),
  z.object({ op: z.literal('page-delete'), id }).strict(),
]);

export const connectionSetupSchema = z
  .object({
    type: integrationTypeSchema,
    name: widgetName,
    url: z
      .string()
      .trim()
      .min(1)
      .max(2048)
      .refine((value) => {
        try {
          const url = new URL(value);
          return (
            ['http:', 'https:'].includes(url.protocol) &&
            !url.username &&
            !url.password &&
            !url.search &&
            !url.hash
          );
        } catch {
          // Schema refinement: an unparseable URL is simply invalid input.
          return false;
        }
      }),
    /** Whether the suggested form starts with "Allow private network" checked; the person still decides. */
    allowPrivate: z.boolean().optional(),
    ...publicFieldShape(255, true),
    ...publicBooleanShape(),
  })
  .strict()
  .refine((value) => {
    const url = definitionOf(value.type)?.fields.find(({ kind }) => kind === 'url');
    return !url?.httpsOnly || value.url.startsWith('https://');
  });

type WidgetChange = z.output<typeof widgetChangeSchema>;
type Db = Parameters<typeof createPageWidgetStore>[0];

function movePageWidget(db: Db, change: Extract<WidgetChange, { op: 'move' }>) {
  const store = createPageWidgetStore(db);
  const widget = store.get(change.id);
  if (!widget || !db.prepare('SELECT id FROM pages WHERE id=?').get(change.pageId))
    throw new Error('Widget or page not found');
  const staying = widget.pageId === change.pageId;
  const siblings = store.idsOf(change.pageId).length - (staying ? 1 : 0);
  if ((!staying && !store.pageHasRoom(change.pageId)) || change.position > siblings)
    throw new Error('Invalid widget position');
  store.move(widget, change.pageId, change.position);
}

function createPageTile(db: Db, change: Extract<WidgetChange, { op: 'page-create' }>) {
  const checked = checkPageWidget(db, {
    pageId: change.pageId,
    type: change.type,
    name: change.name,
    // Generic connection widgets declare no default and accept only an empty object, as the gallery sends.
    config: resolveWidget(change.type)?.defaultConfig ?? {},
    connectionId: change.connectionId,
    size: 'normal',
  });
  if (!checked.ok) throw new Error(checked.code);
  const store = createPageWidgetStore(db);
  if (!store.pageHasRoom(change.pageId)) throw new Error('widget-limit');
  if (change.position > store.idsOf(change.pageId).length) throw new Error('invalid-position');
  if (!store.hasRoom(change.pageId)) throw new Error('widget-limit');
  return store.insert(checked.value, change.position);
}

function createConnectionWidget(db: Db, change: Extract<WidgetChange, { op: 'create' }>) {
  let connectionId = change.integrationId;
  if (change.source) {
    const legacyId = resolveLegacyConnection(db, change.source);
    if (legacyId === null) throw new Error(legacyUnavailableMessage(change.source));
    connectionId = legacyId;
  }
  const connection =
    connectionId === null || connectionId === undefined
      ? undefined
      : syncDatabase(db)
          .select({ type: integrationInstances.type })
          .from(integrationInstances)
          .where(eq(integrationInstances.id, connectionId))
          .get();
  if (!connection) throw new Error('Connection not found');
  if (
    change.serviceId !== null &&
    change.serviceId !== undefined &&
    !db.prepare('SELECT id FROM services WHERE id=?').get(change.serviceId)
  )
    throw new Error('Service not found');
  db.prepare(
    "INSERT INTO integration_widgets(integration_id,type,name,public_config,service_id) VALUES(?,?,?,'{}',?)",
  ).run(connectionId!, connection.type, change.name, change.serviceId ?? null);
}

export const widgetProposal = defineProposalHandler({
  kind: 'widget',
  change: widgetChangeSchema,
  apply(db, change) {
    if (change.op === 'move') {
      movePageWidget(db, change);
      return;
    }
    if (change.op === 'page-create') return createPageTile(db, change);
    if (change.op === 'page-delete') {
      if (!createPageWidgetStore(db).remove(change.id)) throw new Error('widget-not-found');
      return change.id;
    }
    if (change.op === 'create') {
      createConnectionWidget(db, change);
      return;
    }
    if (change.op === 'link') {
      if (
        change.serviceId !== null &&
        !db.prepare('SELECT id FROM services WHERE id=?').get(change.serviceId)
      )
        throw new Error('Service not found');
      if (
        !db
          .prepare('UPDATE integration_widgets SET service_id=? WHERE id=?')
          .run(change.serviceId, change.id).changes
      )
        throw new Error('Widget not found');
      return;
    }
    if (!db.prepare('DELETE FROM integration_widgets WHERE id=?').run(change.id).changes)
      throw new Error('Widget not found');
  },
});

export const connectionSetupProposal = defineProposalHandler({
  kind: 'connection-setup',
  change: connectionSetupSchema,
  // An approved request for the person to finish in the integration form; nothing is written.
  bumpsVersion: false,
  apply() {},
});

export const connectionDeleteProposal = defineProposalHandler({
  kind: 'connection-delete',
  change: z.object({ op: z.literal('delete'), id }).strict(),
  apply(db, change) {
    if (
      db.prepare('SELECT id FROM services WHERE host_connection_id=? LIMIT 1').get(change.id) ||
      db
        .prepare('SELECT service_id FROM integration_resource_links WHERE integration_id=? LIMIT 1')
        .get(change.id)
    )
      throw new Error('connection-has-links');
    const outcome = deleteConnectionRow(db, change.id);
    if (outcome === 'missing') throw new Error('connection-not-found');
    if (outcome === 'has-widgets') throw new Error('connection-has-widgets');
    return change.id;
  },
});

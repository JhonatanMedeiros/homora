import { eq } from 'drizzle-orm';
import { InputError } from '../../core/http/errors.js';
import { z } from 'zod';
import { createDatabase, integrationInstances, integrationWidgets, services } from '@homora/db';
import {
  integrationWidgetFields,
  legacyUnavailableCode,
  type LegacyWidgetSource,
} from '@homora/integrations';
import { readHiddenFields } from '@homora/widgets';

type Db = ReturnType<typeof createDatabase>['db'];
type Connection = typeof integrationInstances.$inferSelect;
const widgetSchema = z
  .object({
    id: z.number(),
    integrationId: z.number(),
    type: z.string(),
    name: z.string(),
    publicConfig: z.string(),
    serviceId: z.number().nullable(),
  })
  .strict();

/** Only what was hidden is stored, and only ids the type still declares. */
const storedConfig = (type: string, hidden: string[]) => {
  const hiddenFields = readHiddenFields(integrationWidgetFields(type), hidden) ?? [];
  return JSON.stringify(hiddenFields.length > 0 ? { hiddenFields } : {});
};

/** A widget as callers see it; unreadable stored options hide nothing. */
function view(row: unknown) {
  const { publicConfig, ...widget } = widgetSchema.parse(row);
  let stored: unknown;
  try {
    stored = (JSON.parse(publicConfig) as { hiddenFields?: unknown } | null)?.hiddenFields;
  } catch {
    stored = undefined;
  }
  const fields = integrationWidgetFields(widget.type);
  return { ...widget, hiddenFields: readHiddenFields(fields, stored) ?? [] };
}

/** Storage operations for dashboard widgets attached to integration connections. */
export function createIntegrationWidgets(
  db: Db,
  findConnection: (id: number) => Promise<Connection | undefined>,
  migrateLegacy: () => Map<LegacyWidgetSource, number | null>,
) {
  async function serviceExists(id: number) {
    return (
      (await db.select({ id: services.id }).from(services).where(eq(services.id, id))).length > 0
    );
  }

  return {
    async listWidgets() {
      const rows = await db.select().from(integrationWidgets);
      return rows.map((row) => view(row));
    },
    async createWidget(
      target: { integrationId: number } | { source: LegacyWidgetSource },
      name: string,
      serviceId: number | null = null,
      hiddenFields: string[] = [],
    ) {
      const legacyIds = migrateLegacy();
      const legacyId = 'source' in target ? legacyIds.get(target.source) : undefined;
      if ('source' in target && !legacyId)
        throw new InputError(legacyUnavailableCode(target.source));
      const connection = await findConnection(
        'source' in target ? legacyId! : target.integrationId,
      );
      if (!connection) return null;
      if (serviceId !== null && !(await serviceExists(serviceId)))
        return 'service-missing' as const;
      const [widget] = await db
        .insert(integrationWidgets)
        .values({
          integrationId: connection.id,
          type: connection.type,
          name,
          publicConfig: storedConfig(connection.type, hiddenFields),
          serviceId,
        })
        .returning();
      return view(widget);
    },
    async updateWidget(
      id: number,
      patch: { serviceId?: number | null; name?: string; hiddenFields?: string[] },
    ) {
      const serviceId = patch.serviceId;
      if (serviceId !== undefined && serviceId !== null && !(await serviceExists(serviceId)))
        return 'service-missing' as const;
      const { hiddenFields, ...values } = patch;
      let publicConfig: string | undefined;
      if (hiddenFields) {
        const [current] = await db
          .select({ type: integrationWidgets.type })
          .from(integrationWidgets)
          .where(eq(integrationWidgets.id, id));
        if (!current) return null;
        publicConfig = storedConfig(current.type, hiddenFields);
      }
      const [widget] = await db
        .update(integrationWidgets)
        .set({ ...values, ...(publicConfig !== undefined && { publicConfig }) })
        .where(eq(integrationWidgets.id, id))
        .returning();
      return widget ? view(widget) : null;
    },
    async deleteWidget(id: number) {
      const rows = await db
        .delete(integrationWidgets)
        .where(eq(integrationWidgets.id, id))
        .returning();
      return rows.length > 0;
    },
  };
}

import type { IntegrationContext, IntegrationRegistration } from '@homora/integrations/backend';
import { InputError } from '../../core/http/errors.js';

/** Explicit registration keeps untrusted or unknown integration types from executing code. */
export function createIntegrationRegistry<T extends IntegrationRegistration>(
  adapters: readonly T[],
) {
  const entries = new Map<string, T>();
  for (const adapter of adapters) {
    if (entries.has(adapter.type)) throw new Error(`Duplicate integration type: ${adapter.type}`);
    entries.set(adapter.type, adapter);
  }
  return {
    list: () =>
      [...entries.values()].map(({ type, label, capabilities }) => ({
        type,
        label,
        capabilities: [...capabilities],
      })),
    /** Public definitions (fields, display) for clients; code adapters carry metadata only. */
    describe: () =>
      [...entries.values()].map(({ type, label, capabilities, definition }) =>
        Object.assign(
          {
            type,
            label,
            capabilities: [...capabilities],
          },
          definition
            ? {
                kind: definition.kind,
                mark: definition.mark,
                brandIcon: definition.brandIcon,
                fields: [...definition.fields],
                display:
                  definition.display === 'custom'
                    ? definition.display
                    : { ...definition.display, stats: [...definition.display.stats] },
              }
            : {},
        ),
      ),
    get: (type: string) => entries.get(type),
    prepare: (type: string, context: IntegrationContext) => {
      const entry = entries.get(type);
      if (!entry?.prepare) throw new InputError('integration-type-unavailable');
      return entry.prepare(context);
    },
    prepareAddresses: (type: string, context: IntegrationContext) => {
      const entry = entries.get(type);
      if (!entry?.prepareAddresses) throw new InputError('integration-type-unavailable');
      return entry.prepareAddresses(context);
    },
    prepareInventory: (type: string, context: IntegrationContext) => {
      const entry = entries.get(type);
      if (!entry?.prepareInventory) throw new InputError('integration-type-unavailable');
      return entry.prepareInventory(context);
    },
    prepareSystems: (type: string, context: IntegrationContext) => {
      const entry = entries.get(type);
      if (!entry?.prepareSystems) throw new InputError('integration-type-unavailable');
      return entry.prepareSystems(context);
    },
    prepareWidgetQuery: (type: string, context: IntegrationContext) => {
      const entry = entries.get(type);
      if (!entry?.prepareWidgetQuery) throw new InputError('integration-type-unavailable');
      return entry.prepareWidgetQuery(context);
    },
  };
}

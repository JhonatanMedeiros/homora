import { integrationWidgetDefinition } from '@homora/integrations';
import { supportsSource } from '@homora/widgets';
import type { Connection } from '@/features/integrations/connections/index';

type Source = Parameters<typeof supportsSource>[0];

/** The connections a widget can read from: those whose integration offers what it needs. */
export function compatibleConnections(source: Source, connections: Connection[]) {
  return connections.filter((connection) =>
    supportsSource(source, integrationWidgetDefinition(connection.type)?.source ?? null),
  );
}

import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { EventBus } from '../../core/events.js';
import {
  inventoryMonitorRoutes as links,
  inventorySuggestionRoutes as suggestions,
} from '@homora/contracts';
import { registerRoute } from '../../core/http/index.js';
import type { PersonWriter } from '../../core/person-writer.js';
import { answer, answerAsync, InventoryError } from './errors.js';
import {
  assetAvailability,
  assetMonitors,
  monitorChoices,
  monitorEquipment,
  setAssetMonitors,
  type MonitorStates,
} from './monitor-links.js';
import { readSources, type SuggestionConnections } from './source-readings.js';
import { assetSources, markSourcesStale, unlinkSource } from './sources.js';
import { applySuggestion } from './suggestion-apply.js';
import { describeSources, setDismissed } from './suggestions.js';

export function registerMonitorLinkRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  writer: PersonWriter,
  states: MonitorStates,
) {
  registerRoute(app, links.choices, () => ({ monitors: monitorChoices(db) }));
  registerRoute(app, links.availability, () => ({ items: assetAvailability(db, states) }));
  registerRoute(app, links.equipment, () => ({ items: monitorEquipment(db) }));
  registerRoute(app, links.links, ({ params, reply }) =>
    answer(reply, () => ({ monitors: assetMonitors(db, params.uid, states) })),
  );
  registerRoute(app, links.setLinks, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      setAssetMonitors(db, params.uid, body);
      record('inventory-link', params.uid);
      return { monitors: assetMonitors(db, params.uid, states) };
    });
  });
}

export function registerSuggestionRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  writer: PersonWriter,
  connections: SuggestionConnections,
  events: EventBus,
) {
  events.subscribe('connection.changed', ({ connectionId }) => markSourcesStale(db, connectionId));
  registerRoute(app, suggestions.list, async () => ({
    sources: describeSources(db, await readSources(connections)),
  }));
  registerRoute(app, suggestions.apply, async ({ body, request, reply }) => {
    const { record } = await writer(request);
    return answerAsync(reply, async () => {
      const [reading] = await readSources(connections, body.connectionId);
      if (!reading) throw new InventoryError('inventory-not-found');
      const asset = applySuggestion(db, reading, body);
      record('inventory-suggestion', asset.uid);
      return asset;
    });
  });
  registerRoute(app, suggestions.dismiss, async ({ body, request, reply }) => {
    const { record } = await writer(request);
    return answerAsync(reply, async () => {
      const [reading] = await readSources(connections, body.connectionId);
      const item = reading?.items.find((held) => held.externalId === body.externalId);
      if (body.dismissed && !item) throw new InventoryError('inventory-suggestion-stale');
      setDismissed(db, { ...body, label: item?.label ?? '' });
      record('inventory-suggestion', String(body.connectionId));
      return { ok: true as const };
    });
  });
  registerRoute(app, suggestions.sources, ({ params, reply }) =>
    answer(reply, () => ({ sources: assetSources(db, params.uid) })),
  );
  registerRoute(app, suggestions.unlink, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      unlinkSource(db, params.uid, body);
      record('inventory-link', params.uid);
      return { ok: true as const };
    });
  });
}

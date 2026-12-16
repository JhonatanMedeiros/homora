import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  inventoryLocationRoutes as locations,
  inventoryRackRoutes as racks,
} from '@homora/contracts';
import { registerRoute } from '../../../core/http/index.js';
import type { PersonWriter } from '../../../core/person-writer.js';
import { answer } from '../errors.js';
import {
  createLocation,
  listLocations,
  locationRemoval,
  removeLocation,
  updateLocation,
} from './locations.js';
import { createRack, getRack, listRacks, removeRack, updateRack } from './racks.js';
import { placeAsset, unplaceAsset } from '../assets/index.js';

function registerLocationRoutes(app: FastifyInstance, db: DatabaseSync, writer: PersonWriter) {
  registerRoute(app, locations.list, () => ({ locations: listLocations(db) }));
  registerRoute(app, locations.create, async ({ body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const created = createLocation(db, body);
      record('inventory-place', created.uid);
      return created;
    });
  });
  registerRoute(app, locations.update, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const updated = updateLocation(db, params.uid, body);
      record('inventory-place', params.uid);
      return updated;
    });
  });
  registerRoute(app, locations.removal, ({ params, reply }) =>
    answer(reply, () => locationRemoval(db, params.uid)),
  );
  registerRoute(app, locations.remove, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      removeLocation(db, params.uid, body.fingerprint);
      record('inventory-delete', params.uid);
      return { ok: true as const };
    });
  });
}

function registerRackRoutes(app: FastifyInstance, db: DatabaseSync, writer: PersonWriter) {
  registerRoute(app, racks.list, () => ({ racks: listRacks(db) }));
  registerRoute(app, racks.get, ({ params, reply }) =>
    answer(reply, () => getRack(db, params.uid)),
  );
  registerRoute(app, racks.create, async ({ body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const created = createRack(db, body);
      record('inventory-place', created.uid);
      return created;
    });
  });
  registerRoute(app, racks.update, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const updated = updateRack(db, params.uid, body);
      record('inventory-place', params.uid);
      return updated;
    });
  });
  registerRoute(app, racks.remove, async ({ params, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      removeRack(db, params.uid);
      record('inventory-delete', params.uid);
      return { ok: true as const };
    });
  });
}

export function registerPlaceRoutes(app: FastifyInstance, db: DatabaseSync, writer: PersonWriter) {
  registerLocationRoutes(app, db, writer);
  registerRackRoutes(app, db, writer);
  registerRoute(app, racks.place, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const placed = placeAsset(db, params.uid, body);
      record('inventory-place', params.uid);
      return placed;
    });
  });
  registerRoute(app, racks.unplace, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const removed = unplaceAsset(db, params.uid, body.version);
      record('inventory-place', params.uid);
      return removed;
    });
  });
}

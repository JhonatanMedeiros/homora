import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { inventoryEnergyRoutes as energy } from '@homora/contracts';
import { registerRoute } from '../../../core/http/index.js';
import type { PersonWriter } from '../../../core/person-writer.js';
import {
  addReading,
  assetEnergy,
  listTariffs,
  removeConsumption,
  removeReading,
  removeTariff,
  setConsumption,
  setTariff,
} from './energy-records.js';
import { energyPreview, energyReport } from './energy-report.js';
import { answer } from '../errors.js';

export function registerEnergyRoutes(app: FastifyInstance, db: DatabaseSync, writer: PersonWriter) {
  registerRoute(app, energy.tariffs, () => ({ tariffs: listTariffs(db) }));
  registerRoute(app, energy.report, ({ query, reply }) =>
    answer(reply, () => energyReport(db, query)),
  );
  // A calculation only: a POST because it takes a body, and it stores nothing.
  registerRoute(app, energy.preview, ({ body, reply }) =>
    answer(reply, () => energyPreview(db, body)),
  );
  registerRoute(app, energy.asset, ({ params, reply }) =>
    answer(reply, () => assetEnergy(db, params.uid)),
  );
  registerRoute(app, energy.setTariff, async ({ body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      setTariff(db, body);
      record('inventory-energy', body.currency);
      return { ok: true as const };
    });
  });
  registerRoute(app, energy.setConsumption, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const saved = setConsumption(db, params.uid, body);
      record('inventory-energy', params.uid);
      return saved;
    });
  });
  registerRoute(app, energy.addReading, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const saved = addReading(db, params.uid, body);
      record('inventory-energy', params.uid);
      return saved;
    });
  });
  const removals = [
    [energy.removeTariff, removeTariff],
    [energy.removeConsumption, removeConsumption],
    [energy.removeReading, removeReading],
  ] as const;
  for (const [route, remove] of removals)
    registerRoute(app, route, async ({ params, request, reply }) => {
      const { record } = await writer(request);
      return answer(reply, () => {
        remove(db, params.id);
        record('inventory-energy', String(params.id));
        return { ok: true as const };
      });
    });
}

/** Energy estimates and meter readings. Signed-in web interface only. */
import { z } from 'zod';
import { idParams, okResponse } from './common.js';
import {
  dateOnly,
  inventoryNotFound,
  inventoryUid,
  shortText,
  uidParams,
} from './inventory-common.js';
import { defineRoute } from './route.js';

const currency = z.string().regex(/^[A-Z]{3}$/u);
/** Decimal text, so a typed value is never rounded by a float on the way. */
const watts = z
  .string()
  .trim()
  .regex(/^\d{1,6}(?:[.,]\d{1,3})?$/u);
const hours = z
  .string()
  .trim()
  .regex(/^\d{1,2}(?:[.,]\d{1,2})?$/u);
const rate = z
  .string()
  .trim()
  .regex(/^\d{1,6}(?:[.,]\d{1,6})?$/u);

export const tariffSchema = z.object({
  id: z.number(),
  currency,
  effectiveFrom: z.string(),
  /** Price of one kilowatt-hour. */
  rate: z.string(),
  note: z.string(),
});
export type Tariff = z.output<typeof tariffSchema>;

export const consumptionSchema = z.object({
  id: z.number(),
  effectiveFrom: z.string(),
  /** Null is unknown from this date on, which is not the same as zero. */
  watts: z.string().nullable(),
  hours: z.string().nullable(),
  currency: z.string().nullable(),
  note: z.string(),
});
export type Consumption = z.output<typeof consumptionSchema>;

export const readingSchema = z.object({
  id: z.number(),
  readOn: z.string(),
  watts: z.string(),
  note: z.string(),
});
export type MeterReading = z.output<typeof readingSchema>;

export const assetEnergySchema = z.object({
  consumption: z.array(consumptionSchema),
  readings: z.array(readingSchema),
});
export type AssetEnergy = z.output<typeof assetEnergySchema>;

const money = z.object({ currency: z.string(), amount: z.number() });
const totals = z.object({ kWh: z.number(), costs: z.array(money) });
export type EnergyTotals = z.output<typeof totals>;

export const energyRowSchema = totals.extend({
  assetUid: z.string(),
  name: z.string(),
  kind: z.enum(['equipment', 'component']),
  countedDays: z.number(),
  /** Days with no watts or hours recorded; they add nothing and are not zero use. */
  missingDays: z.number(),
  unpricedDays: z.number(),
  /** A part whose device already has its own figures, so it is not added twice. */
  includedIn: z.string().nullable(),
  measured: z.object({ readOn: z.string(), watts: z.string() }).nullable(),
});
export type EnergyRow = z.output<typeof energyRowSchema>;

export const energyReportSchema = z.object({
  from: z.string(),
  to: z.string(),
  rows: z.array(energyRowSchema),
  total: totals,
});
export type EnergyReport = z.output<typeof energyReportSchema>;

const period = { from: dateOnly, to: dateOnly };

export const tariffInput = z.strictObject({
  currency,
  effectiveFrom: dateOnly,
  rate,
  note: shortText.default(''),
});
export type TariffInput = z.output<typeof tariffInput>;

export const consumptionInput = z.strictObject({
  effectiveFrom: dateOnly,
  watts: watts.nullable(),
  hours: hours.nullable(),
  currency: currency.nullable(),
  note: shortText.default(''),
});
export type ConsumptionInput = z.output<typeof consumptionInput>;

export const readingInput = z.strictObject({
  readOn: dateOnly,
  watts,
  note: shortText.default(''),
});
export type ReadingInput = z.output<typeof readingInput>;

const previewInput = z.strictObject({
  ...period,
  assetUid: inventoryUid,
  watts,
  hours,
  currency,
});
export type EnergyPreviewInput = z.output<typeof previewInput>;

const byUid = { params: uidParams, ...inventoryNotFound } as const;
const byId = { params: idParams, invalidParams: inventoryNotFound.invalidParams } as const;
const base = '/api/inventory/energy';

export const inventoryEnergyRoutes = {
  tariffs: defineRoute({
    method: 'GET',
    path: `${base}/tariffs`,
    access: 'session',
    response: z.object({ tariffs: z.array(tariffSchema) }),
  }),
  setTariff: defineRoute({
    method: 'PUT',
    path: `${base}/tariffs`,
    access: 'session',
    body: tariffInput,
    response: okResponse,
  }),
  removeTariff: defineRoute({
    method: 'DELETE',
    path: `${base}/tariffs/:id`,
    access: 'session',
    ...byId,
    response: okResponse,
  }),
  report: defineRoute({
    method: 'GET',
    path: `${base}/report`,
    access: 'session',
    query: z.strictObject(period),
    response: energyReportSchema,
  }),
  preview: defineRoute({
    method: 'POST',
    path: `${base}/preview`,
    access: 'session',
    body: previewInput,
    response: z.object({ current: totals, proposed: totals }),
  }),
  asset: defineRoute({
    method: 'GET',
    path: '/api/inventory/assets/:uid/energy',
    access: 'session',
    ...byUid,
    response: assetEnergySchema,
  }),
  setConsumption: defineRoute({
    method: 'PUT',
    path: '/api/inventory/assets/:uid/consumption',
    access: 'session',
    ...byUid,
    body: consumptionInput,
    response: assetEnergySchema,
  }),
  removeConsumption: defineRoute({
    method: 'DELETE',
    path: `${base}/consumption/:id`,
    access: 'session',
    ...byId,
    response: okResponse,
  }),
  addReading: defineRoute({
    method: 'POST',
    path: '/api/inventory/assets/:uid/readings',
    access: 'session',
    ...byUid,
    body: readingInput,
    response: assetEnergySchema,
    status: 201,
  }),
  removeReading: defineRoute({
    method: 'DELETE',
    path: `${base}/readings/:id`,
    access: 'session',
    ...byId,
    response: okResponse,
  }),
};

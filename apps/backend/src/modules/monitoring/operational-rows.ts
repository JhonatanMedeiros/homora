import { z } from 'zod';

/** Rows the operational MCP tools read. Strict so an extra column cannot leak into the response. */
export const countRow = z.object({ n: z.number() }).strict();
export const pinRow = z.object({ id: z.number(), name: z.string() }).strict();
export const settingRow = z.object({ key: z.string(), value: z.string() }).strict();
export const incidentAgentRow = z
  .object({
    id: z.number(),
    serviceId: z.number(),
    serviceName: z.string(),
    startedAt: z.number(),
    endedAt: z.number().nullable(),
    durationMs: z.number(),
    reason: z.string(),
    httpStatus: z.number().nullable(),
    failedChecks: z.number(),
    origin: z.string(),
  })
  .strict();
export const pageWidgetRow = z
  .object({
    id: z.number(),
    pageId: z.number(),
    type: z.string(),
    name: z.string(),
    connectionId: z.number().nullable(),
    config: z.string(),
  })
  .strict();

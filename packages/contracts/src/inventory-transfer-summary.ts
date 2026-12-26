import { z } from 'zod';
import { defineRoute } from './route.js';

export const inventoryTransferRoutes = {
  /** What an export with the inventory would carry, before asking for it. */
  summary: defineRoute({
    method: 'GET',
    path: '/api/inventory/transfer',
    access: 'session',
    response: z.object({
      assets: z.number(),
      diagrams: z.number(),
      characters: z.number(),
      /** The largest file an import reads. */
      limit: z.number(),
    }),
  }),
};

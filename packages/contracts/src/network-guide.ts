/** The guide of the Network page: which steps are done, and what a person hid or skipped. */
import { z } from 'zod';
import { NETWORK_GUIDE_STEPS } from '@homora/shared';
import { defineRoute } from './route.js';

const step = z.enum(NETWORK_GUIDE_STEPS);

export const networkGuideSchema = z.object({
  dismissed: z.boolean(),
  /** Every step, in the order to follow. */
  steps: z.array(z.object({ id: step, done: z.boolean(), skipped: z.boolean() })),
});
export type NetworkGuide = z.output<typeof networkGuideSchema>;

/** Under the inventory's path, so whatever refreshes the inventory on screen refreshes this. */
const path = '/api/inventory/network-guide';

export const networkGuideRoutes = {
  read: defineRoute({ method: 'GET', path, access: 'session', response: networkGuideSchema }),
  save: defineRoute({
    method: 'PUT',
    path,
    access: 'session',
    body: z.strictObject({
      dismissed: z.boolean().optional(),
      /** The whole list, replacing the stored one. */
      skipped: z.array(step).max(NETWORK_GUIDE_STEPS.length).optional(),
    }),
    response: networkGuideSchema,
  }),
};

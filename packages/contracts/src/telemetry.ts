import { z } from 'zod';
import { okResponse } from './common.js';
import { defineRoute } from './route.js';

const status = z.object({
  /** This build or installation has a PostHog project to send to. */
  available: z.boolean(),
  /** `DO_NOT_TRACK`, `HOMORA_TELEMETRY_DISABLED` or `CI` keeps it off whatever was chosen. */
  blocked: z.boolean(),
  enabled: z.boolean(),
});
export type TelemetryStatus = z.output<typeof status>;

/** Opt-in error reports. Off until a signed-in person turns it on. */
export const telemetry = {
  read: defineRoute({ method: 'GET', path: '/api/telemetry', access: 'session', response: status }),
  save: defineRoute({
    method: 'PUT',
    path: '/api/telemetry',
    access: 'session',
    body: z.strictObject({ enabled: z.boolean() }),
    response: status,
  }),
  /**
   * An error the web interface caught. The server drops it unless reporting is on, and rebuilds it
   * from an allowlist before anything leaves: the message is never accepted.
   */
  report: defineRoute({
    method: 'POST',
    path: '/api/telemetry/errors',
    access: 'session',
    body: z.strictObject({
      type: z.string().max(100),
      /** The `at …` lines of the stack, without the message. */
      frames: z.array(z.string().max(500)).max(50),
    }),
    response: okResponse,
  }),
};

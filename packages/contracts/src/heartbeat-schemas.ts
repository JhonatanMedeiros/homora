import { z } from 'zod';

const minute = 60_000;
const day = 24 * 60 * minute;
const timezone = z.string().min(1).max(100);
const identifier = z.string().regex(/^[A-Za-z0-9._:-]{1,128}$/u);

/** Calendar schedules are interpreted in their IANA timezone; interval schedules use UTC. */
export const heartbeatScheduleSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('interval'),
    intervalMs: z
      .number()
      .int()
      .min(minute)
      .max(366 * day),
    anchor: z.number().int().nonnegative().safe(),
  }),
  z.strictObject({
    kind: z.literal('times'),
    times: z
      .array(z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/u))
      .min(1)
      .max(1440),
    timezone,
  }),
  z.strictObject({ kind: z.literal('cron'), expression: z.string().min(1).max(200), timezone }),
]);
export const heartbeatInputSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  isPublic: z.boolean().default(false),
  serviceId: z.number().int().safe().positive().nullable().optional(),
  schedule: heartbeatScheduleSchema,
  toleranceMs: z
    .number()
    .int()
    .min(0)
    .max(30 * day),
  maxRuntimeMs: z
    .number()
    .int()
    .min(minute)
    .max(30 * day)
    .nullable(),
});
export const heartbeatEventSchema = z.strictObject({
  type: z.enum(['start', 'success', 'failure', 'signal']),
  eventId: identifier,
  occurredAt: z.number().int().nonnegative().safe().optional(),
  runId: identifier.optional(),
  message: z
    .string()
    .max(500)
    .refine((value) =>
      Array.from(value).every((character) => {
        const code = character.codePointAt(0) ?? 0;
        return code >= 32 && code !== 127;
      }),
    )
    .optional(),
});
export type HeartbeatInput = z.infer<typeof heartbeatInputSchema>;
export type HeartbeatEventInput = z.infer<typeof heartbeatEventSchema>;

/** Portable associations name a service by the same key used by additive imports. */
export type PortableHeartbeat = Omit<HeartbeatInput, 'isPublic' | 'serviceId'> & {
  service?: { category: string; url: string };
};

import { z } from 'zod';

/** Weekly local-time windows. Day 0 is Sunday; an end before the start crosses midnight. */
export const alertScheduleSchema = z
  .object({
    timeZone: z
      .string()
      .min(1)
      .max(80)
      .refine((value) => {
        try {
          return (
            new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone.length > 0
          );
        } catch {
          return false;
        }
      }),
    windows: z
      .array(
        z
          .object({
            day: z.number().int().min(0).max(6),
            startMinute: z.number().int().min(0).max(1439),
            endMinute: z.number().int().min(0).max(1440),
          })
          .strict()
          .refine(({ startMinute, endMinute }) => startMinute !== endMinute),
      )
      .min(1)
      .max(50),
  })
  .strict();
export type AlertSchedule = z.infer<typeof alertScheduleSchema>;

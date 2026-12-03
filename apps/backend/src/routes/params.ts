import { z } from 'zod';

const numericIdSchema = z
  .string()
  .regex(/^\d+$/)
  .transform(Number)
  .pipe(z.number().int().safe().positive());

/** A positive integer path id, or null when the segment is not one. */
export function parseId(value: string): number | null {
  const parsed = numericIdSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

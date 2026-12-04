import { z } from 'zod';

const passwordValueSchema = z
  .string()
  .max(1024)
  .refine((password) => new TextEncoder().encode(password).length <= 1024);

export const setupSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    email: z.email().max(254),
    password: passwordValueSchema.min(8),
  })
  .strict();

export const profileSchema = z.object({ name: z.string().trim().min(1).max(80) }).strict();

/** E-mail is the sign-in name, so a change needs the password again; it is stored in lower case. */
export const changeEmailSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)),
    currentPassword: passwordValueSchema.min(1),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: passwordValueSchema.min(1),
    newPassword: passwordValueSchema.min(8),
    revokeOthers: z.boolean().default(true),
  })
  .strict();

export const auditQuerySchema = z
  .object({
    kind: z.enum(['access', 'account', 'proposal', 'agent']).optional(),
    outcome: z.enum(['success', 'failure', 'refused']).optional(),
    before: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .strict();

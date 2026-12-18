import { z } from 'zod';
import { defineRoute } from './route.js';

/** Every outcome the rehearsal can report; the screen and the command each word them. */
export const REHEARSAL_CODES = [
  'file-ok',
  'file-missing',
  'file-unreadable',
  'integrity-ok',
  'integrity-failed',
  'current',
  'upgradable',
  'ahead',
  'diverged',
  'empty',
  'key-ok',
  'key-not-needed',
  'key-missing',
  'key-invalid',
  'key-mismatch',
  'key-unreadable',
  'session-ok',
  'session-missing',
  'assets-ok',
  'assets-none',
  'assets-missing',
  'pending-none',
  'pending-recent',
  'pending-old',
  'unchecked',
] as const;

const component = z.object({
  id: z.enum(['file', 'integrity', 'migrations', 'key', 'session-secret', 'assets', 'pending']),
  status: z.enum(['ok', 'warning', 'missing', 'incompatible']),
  code: z.enum(REHEARSAL_CODES),
  counts: z.record(z.string(), z.number()).optional(),
});
export const rehearsalResultSchema = z.object({
  verdict: z.enum(['ready', 'ready-with-warnings', 'not-ready']),
  backupCreatedAt: z.string().nullable(),
  components: z.array(component),
  pending: z.array(
    z.object({ kind: z.string(), count: z.number(), oldestAt: z.number().nullable() }),
  ),
});
export type RehearsalResult = z.output<typeof rehearsalResultSchema>;
export type RehearsalComponent = RehearsalResult['components'][number];

/** A backup copy is named, never addressed by a path: the server lists what it will open. */
export const restore = {
  backups: defineRoute({
    method: 'GET',
    path: '/api/restore/rehearsal/backups',
    access: 'session',
    response: z.object({
      backups: z.array(z.object({ name: z.string(), bytes: z.number(), modifiedAt: z.number() })),
    }),
  }),
  rehearse: defineRoute({
    method: 'POST',
    path: '/api/restore/rehearsal',
    access: 'session',
    body: z.object({ name: z.string().min(1).max(255) }).strict(),
    response: rehearsalResultSchema,
    errors: ['backup-not-found', 'rehearsal-busy'],
  }),
};

import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { hasSealedValues, type createVault } from '../../core/vault.js';

// Deliberately exclude display names, comments, quoted local parts and international addresses.
export const mailbox = z
  .string()
  .max(254)
  .regex(
    /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/u,
  );
const settingsSchema = z
  .object({
    host: z
      .string()
      .trim()
      .min(1)
      .max(253)
      .regex(/^[A-Za-z0-9.:-]+$/u),
    port: z.number().int().min(1).max(65535),
    tlsMode: z.enum(['starttls', 'implicit']),
    allowPrivate: z.boolean(),
    username: z
      .string()
      .max(256)
      .regex(/^[^\r\n]*$/u),
    password: z.string().max(1024),
    fromAddress: mailbox,
  })
  .strict();
type Vault = ReturnType<typeof createVault>;
const smtpRow = z.object({
  host: z.string(),
  port: z.number(),
  tls_mode: z.enum(['starttls', 'implicit']),
  allow_private: z.number(),
  username: z.string().nullable(),
  password: z.string().nullable(),
  from_address: z.string(),
});
const savedSmtp = smtpRow.optional();
type Row = z.infer<typeof smtpRow>;
function readCredentials(r: Row | undefined, vault?: Vault) {
  if (!r) throw new Error('SMTP not configured');
  if (!vault && r.password) throw new Error('Vault unavailable');
  const data = settingsSchema.parse({
    host: r.host,
    port: r.port,
    tlsMode: r.tls_mode,
    allowPrivate: !!r.allow_private,
    username: r.username ?? '',
    password: r.password ? vault!.unseal(r.password) : '',
    fromAddress: r.from_address,
  });
  if (!!data.username !== !!data.password) throw new Error('Invalid SMTP authentication');
  return data;
}

export function createSmtpSettings(db: DatabaseSync, vault?: Vault) {
  const row = () => savedSmtp.parse(db.prepare('SELECT * FROM smtp_settings WHERE id=1').get());
  function get() {
    const r = row();
    return r
      ? {
          host: r.host,
          port: r.port,
          tlsMode: r.tls_mode,
          allowPrivate: !!r.allow_private,
          username: r.username ?? '',
          hasPassword: !!r.password,
          fromAddress: r.from_address,
        }
      : null;
  }
  function save(input: unknown) {
    if (!vault) throw new Error('Vault unavailable');
    const data = settingsSchema.parse(input);
    const previous = row();
    const password = data.username
      ? data.password
        ? vault.seal(data.password, !hasSealedValues(db))
        : previous?.username === data.username
          ? previous.password
          : null
      : null;
    if (data.username && !password) throw new Error('Password required');
    if (!data.username && data.password) throw new Error('Username required');
    db.prepare(
      `INSERT INTO smtp_settings(id,host,port,tls_mode,allow_private,username,password,from_address) VALUES(1,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET host=excluded.host,port=excluded.port,tls_mode=excluded.tls_mode,allow_private=excluded.allow_private,username=excluded.username,password=excluded.password,from_address=excluded.from_address`,
    ).run(
      data.host,
      data.port,
      data.tlsMode,
      Number(data.allowPrivate),
      data.username || null,
      password,
      data.fromAddress,
    );
    return get();
  }
  const credentials = () => readCredentials(row(), vault);
  return { get, save, credentials };
}

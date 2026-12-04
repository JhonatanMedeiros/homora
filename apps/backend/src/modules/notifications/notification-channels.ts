import type { DatabaseSync } from 'node:sqlite';
import { asc, eq } from 'drizzle-orm';
import { notificationChannels, syncDatabase } from '@homora/db';
import { z } from 'zod';
import { supportedLocales } from '@homora/i18n';
import { mailbox } from './smtp-settings.js';
import { hasSealedValues, type createVault } from '../../core/vault.js';

export const CHANNEL_TYPES = ['webhook', 'telegram', 'ntfy', 'discord', 'slack', 'email'] as const;
/** A stored channel, column names as stored; the secret is sealed by the vault. */
const channelRow = z.object({
  id: z.number(),
  name: z.string(),
  type: z.enum(CHANNEL_TYPES),
  secret: z.string(),
  enabled: z.number(),
  allow_private: z.number(),
  include_url: z.number(),
  locale: z.enum(supportedLocales),
  created_at: z.string(),
  last_sent_at: z.string().nullable(),
  last_error: z.string().nullable(),
  failures: z.number(),
});
export type NotificationChannel = z.infer<typeof channelRow>;

const DISCORD_HOSTS = /^(?:(?:ptb|canary)\.)?discord(?:app)?\.com$/;

const channelSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    type: z.enum(CHANNEL_TYPES),
    enabled: z.boolean(),
    allowPrivate: z.boolean().default(false),
    includeUrl: z.boolean().default(false),
    locale: z.enum(supportedLocales).optional(),
    destination: z.string().max(2048).optional(),
    token: z.string().max(256).optional(),
    chatId: z.string().max(128).optional(),
    signingSecret: z.string().max(256).optional(),
    clearSigningSecret: z.boolean().optional(),
    recipients: z.array(mailbox).min(1).max(5).optional(),
  })
  .strict();
const secretsSchema = z
  .object({
    destination: z.string().max(2048).optional(),
    token: z.string().max(256).optional(),
    chatId: z.string().max(128).optional(),
    signingSecret: z.string().max(256).optional(),
    recipients: z.array(mailbox).min(1).max(5).optional(),
  })
  .strict();
type Vault = ReturnType<typeof createVault>;

/** Ids of the channels that receive alerts, in order. */
export const enabledChannels = (db: DatabaseSync) =>
  syncDatabase(db)
    .select({ id: notificationChannels.id })
    .from(notificationChannels)
    .where(eq(notificationChannels.enabled, true))
    .orderBy(asc(notificationChannels.id))
    .all();

export function createNotificationChannels(db: DatabaseSync, vault?: Vault) {
  const row = (id: number) =>
    channelRow
      .optional()
      .parse(db.prepare('SELECT * FROM notification_channels WHERE id=?').get(id));
  const publicRow = (c: NotificationChannel) => ({
    id: c.id,
    name: c.name,
    type: c.type,
    enabled: !!c.enabled,
    allowPrivate: !!c.allow_private,
    includeUrl: !!c.include_url,
    locale: c.locale,
    hasSecret: true,
    ...(c.type === 'email' ? { recipients: credentials(c).recipients } : {}),
    createdAt: c.created_at,
    lastSentAt: c.last_sent_at,
    lastError: c.last_error,
    failures: c.failures,
  });
  function credentials(c: NotificationChannel) {
    if (!vault) throw new Error('Vault unavailable');
    return secretsSchema.parse(JSON.parse(vault.unseal(c.secret)) as unknown);
  }
  function save(input: unknown, id?: number) {
    if (!vault) throw new Error('Vault unavailable');
    const data = channelSchema.parse(input);
    const old = id === undefined ? undefined : row(id);
    if (id !== undefined && !old) return null;
    const previous = old && old.type === data.type ? credentials(old) : {};
    const secret =
      data.type === 'email'
        ? { recipients: data.recipients ?? previous.recipients }
        : data.type === 'telegram'
          ? { token: data.token || previous.token, chatId: data.chatId || previous.chatId }
          : data.type === 'ntfy'
            ? {
                destination: data.destination || previous.destination,
                // An empty token on edit keeps the stored one; there is no way to clear it but replacing the channel.
                token: data.token || previous.token,
              }
            : {
                destination: data.destination || previous.destination,
                ...(data.type === 'webhook'
                  ? {
                      signingSecret: data.clearSigningSecret
                        ? undefined
                        : data.signingSecret || previous.signingSecret,
                    }
                  : {}),
              };
    if (data.type === 'email') {
      if (
        !secret.recipients ||
        new Set(secret.recipients.map((r) => r.toLowerCase())).size !== secret.recipients.length
      )
        throw new Error('Invalid recipients');
    } else if (data.type !== 'telegram') {
      if (!secret.destination) throw new Error('Destination required');
      const url = new URL(secret.destination);
      const secure = url.protocol === 'https:';
      // ntfy on the LAN is usually plain HTTP; that is only accepted for a private address without a token.
      const lan = data.type === 'ntfy' && data.allowPrivate && !('token' in secret && secret.token);
      if (
        (!secure && !(lan && url.protocol === 'http:')) ||
        url.username ||
        url.password ||
        url.hash
      )
        throw new Error('Invalid destination');
      if (
        data.type === 'discord' &&
        !(
          DISCORD_HOSTS.test(url.hostname) && /^\/api\/webhooks\/\d+\/[\w-]+\/?$/.test(url.pathname)
        )
      )
        throw new Error('Invalid destination');
      if (
        data.type === 'slack' &&
        !(
          url.hostname === 'hooks.slack.com' &&
          /^\/services\/[^/]+/.test(url.pathname) &&
          !url.search &&
          !url.port
        )
      )
        throw new Error('Invalid destination');
      if (data.type === 'ntfy' && (url.pathname.replace(/\/+$/, '') === '' || url.search))
        throw new Error('Invalid destination');
    } else if (
      !secret.token ||
      !secret.chatId ||
      !/^\d+:[A-Za-z0-9_-]+$/.test(secret.token) ||
      !/^-?\d+$/.test(secret.chatId)
    )
      throw new Error('Invalid Telegram credentials');
    // Never create a replacement key over any existing encrypted credentials.
    const sealed = vault.seal(JSON.stringify(secret), !hasSealedValues(db));
    if (old) {
      db.prepare(
        'UPDATE notification_channels SET name=?,type=?,secret=?,enabled=?,allow_private=?,include_url=?,locale=? WHERE id=?',
      ).run(
        data.name,
        data.type,
        sealed,
        Number(data.enabled),
        Number(data.allowPrivate && data.type !== 'slack'),
        Number(data.includeUrl),
        data.locale ?? old.locale,
        old.id,
      );
      return publicRow(row(old.id)!);
    }
    const result = db
      .prepare(
        'INSERT INTO notification_channels(name,type,secret,enabled,allow_private,include_url,locale,created_at) VALUES(?,?,?,?,?,?,?,?)',
      )
      .run(
        data.name,
        data.type,
        sealed,
        Number(data.enabled),
        Number(data.allowPrivate && data.type !== 'slack'),
        Number(data.includeUrl),
        data.locale ?? 'en',
        new Date().toISOString(),
      );
    return publicRow(row(Number(result.lastInsertRowid))!);
  }
  return {
    row,
    credentials,
    list() {
      return z
        .array(channelRow)
        .parse(db.prepare('SELECT * FROM notification_channels ORDER BY id').all())
        .map((channel) => publicRow(channel));
    },
    save,
    remove(id: number) {
      return Number(db.prepare('DELETE FROM notification_channels WHERE id=?').run(id).changes) > 0;
    },
  };
}

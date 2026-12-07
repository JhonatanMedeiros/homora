import { z } from 'zod';
import { supportedLocales } from '@homora/i18n';

export const CHANNEL_TYPES = ['webhook', 'telegram', 'ntfy', 'discord', 'slack', 'email'] as const;

// Deliberately exclude display names, comments, quoted local parts and international addresses.
export const mailbox = z
  .string()
  .max(254)
  .regex(
    /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/u,
  );
/** The outgoing mail server as the form sends it; a blank password keeps the stored one. */
export const smtpSettingsBody = z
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
/** A test message to one address with the saved mail server. */
export const smtpTestBody = z.object({ recipient: mailbox }).strict();

/** A channel as the form sends it; a secret left out keeps the stored one. */
export const channelBody = z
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

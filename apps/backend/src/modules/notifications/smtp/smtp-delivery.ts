import { createTransport } from 'nodemailer';
import { isIP } from 'node:net';
import { checkServerIdentity as requireIdentity } from 'node:tls';
import { authorizeHost } from '../../../core/network/index.js';
import { mailbox } from '@homora/contracts';
import type { createSmtpSettings } from './smtp-settings.js';

async function composeMessage(
  fromAddress: string,
  recipients: string[],
  subject: string,
  text: string,
) {
  if (
    recipients.length === 0 ||
    recipients.length > 5 ||
    new Set(recipients.map((v) => v.toLowerCase())).size !== recipients.length
  )
    throw new Error('Invalid recipients');
  for (const address of recipients) mailbox.parse(address);
  if (
    /[\r\n]/u.test(subject) ||
    Buffer.byteLength(subject) > 512 ||
    Buffer.byteLength(text) > 48 * 1024
  )
    throw new Error('Invalid message');
  const composer = createTransport({
    streamTransport: true,
    buffer: true,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  const compiled = await composer.sendMail({
    from: fromAddress,
    to: recipients,
    subject,
    text,
  });
  const message = compiled.message;
  if (!Buffer.isBuffer(message) || message.length > 65536)
    throw new Error('Message exceeded limit');
  return message;
}

export async function sendEmail(
  settings: ReturnType<typeof createSmtpSettings>,
  recipients: string[],
  subject: string,
  text: string,
) {
  const config = settings.credentials();
  const message = await composeMessage(config.fromAddress, recipients, subject, text);
  const signal = AbortSignal.timeout(15_000);
  const address = await Promise.race([
    authorizeHost(config.host, config.allowPrivate),
    new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => reject(new Error('Timeout')), { once: true });
    }),
  ]);
  if (signal.aborted) throw new Error('Timeout');
  const transport = createTransport({
    host: address.address,
    port: config.port,
    secure: config.tlsMode === 'implicit',
    requireTLS: config.tlsMode === 'starttls',
    tls: {
      servername: isIP(config.host) ? undefined : config.host,
      rejectUnauthorized: true,
      checkServerIdentity: (_host, cert) => requireIdentity(config.host, cert),
    },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 5000,
    maxResponseSize: 16 * 1024,
    disableFileAccess: true,
    disableUrlAccess: true,
    ...(config.username ? { auth: { user: config.username, pass: config.password } } : {}),
  });
  try {
    const result = await transport.sendMail({
      envelope: { from: config.fromAddress, to: recipients },
      raw: message,
      signal,
    });
    if (result.rejected.length > 0 || result.accepted.length !== recipients.length)
      throw new Error('Delivery failed');
  } finally {
    transport.close();
  }
}

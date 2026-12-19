import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getCACertificates, setDefaultCACertificates } from 'node:tls';
import { SMTPServer } from 'smtp-server';
import { expect, it, vi } from 'vitest';
import * as network from '../../../core/network/index.js';
import { sendEmail } from './smtp-delivery.js';
import type { createSmtpSettings } from './smtp-settings.js';

// This test changes Node's process-wide TLS trust roots; use the isolated Vitest project.
// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('../../../core/network/index.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../core/network/index.js')>()),
  authorizeHost: vi.fn<typeof import('../../../core/network/index.js').authorizeHost>(),
}));

function makeCertificate() {
  const dir = mkdtempSync(join(tmpdir(), 'homora-smtp-test-'));
  const key = join(dir, 'key.pem');
  const cert = join(dir, 'cert.pem');
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-keyout',
      key,
      '-out',
      cert,
      '-days',
      '1',
      '-subj',
      '/CN=smtp.example.test',
      '-addext',
      'subjectAltName=DNS:smtp.example.test',
    ],
    { stdio: 'ignore' },
  );
  return { dir, key, certificate: readFileSync(cert, 'utf8') };
}

async function makeServer(key: string, certificate: string, messages: string[]) {
  const server = new SMTPServer({
    key: readFileSync(key),
    cert: certificate,
    onAuth(auth, _session, callback) {
      if (auth.username === 'test-user' && auth.password === 'test-password')
        callback(null, { user: 'test-user' });
      else callback(new Error('Invalid authentication'));
    },
    onData(stream, _session, callback) {
      let data = '';
      stream.on('data', (chunk) => {
        data += String(chunk);
      });
      stream.on('end', () => {
        messages.push(data);
        callback();
      });
    },
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.server.address();
  if (!address || typeof address === 'string') throw new Error('Server did not start');
  return { server, port: address.port };
}

it('delivers through STARTTLS with authentication and rejects an untrusted certificate', async () => {
  const { dir, key, certificate } = makeCertificate();
  const original = getCACertificates('default');
  const messages: string[] = [];
  const { server, port } = await makeServer(key, certificate, messages);
  vi.spyOn(network, 'authorizeHost').mockResolvedValue({ address: '127.0.0.1', family: 4 });
  const settings = {
    credentials: () => ({
      host: 'smtp.example.test',
      port,
      tlsMode: 'starttls' as const,
      allowPrivate: false,
      username: 'test-user',
      password: 'test-password',
      fromAddress: 'sender@example.test',
    }),
  } as ReturnType<typeof createSmtpSettings>;
  try {
    await expect(
      sendEmail(settings, ['recipient@example.test'], 'Alert', 'Test body'),
    ).rejects.toThrow('certificate');
    setDefaultCACertificates([...original, certificate]);
    await sendEmail(settings, ['recipient@example.test'], 'Alert', 'Test body');
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('Test body');
  } finally {
    setDefaultCACertificates(original);
    vi.restoreAllMocks();
    await new Promise<void>((resolve) => {
      server.close(resolve);
    });
    rmSync(dir, { recursive: true, force: true });
  }
});

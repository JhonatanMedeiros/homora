import { expect, it } from 'vitest';
import type { Service, ServiceLink } from '@homora/shared';
import { QR_MAX_CHARS, qrChoices, reviewQrDestination } from './qr-destination';

function service(id: number, name: string, url: string, links?: ServiceLink[]): Service {
  return { id, name, url, category: 'Files', description: '', links };
}

const link = (id: number, url: string, name: string): ServiceLink => ({
  id,
  url,
  name,
  openTarget: null,
  type: null,
});

it('normalizes absolute http addresses and rejects the rest', () => {
  expect(reviewQrDestination('  HTTPS://Files.Example/a b  ')).toEqual({
    ok: true,
    destination: 'https://files.example/a%20b',
  });
  expect(reviewQrDestination('https://files.example/caf\u00E9')).toEqual({
    ok: true,
    destination: 'https://files.example/caf%C3%A9',
  });
  expect(reviewQrDestination('https://files.example')).toEqual({
    ok: true,
    destination: 'https://files.example/',
  });
  expect(reviewQrDestination('https://files.example/library?q=token#section')).toMatchObject({
    ok: true,
    destination: 'https://files.example/library?q=token#section',
  });
  expect(reviewQrDestination('')).toEqual({ ok: false, error: 'empty' });
  expect(reviewQrDestination('files.example/library')).toEqual({ ok: false, error: 'scheme' });
  expect(reviewQrDestination('javascript:alert(1)')).toEqual({ ok: false, error: 'scheme' });
  expect(reviewQrDestination('ftp://files.example/library')).toEqual({
    ok: false,
    error: 'scheme',
  });
  const credentials = reviewQrDestination('https://user:secret@files.example/library');
  expect(credentials).toEqual({ ok: false, error: 'credentials' });
  expect(reviewQrDestination('https://user@files.example/library')).toEqual({
    ok: false,
    error: 'credentials',
  });
  expect(JSON.stringify(credentials)).not.toContain('secret');
  const leaked = reviewQrDestination(
    'https://files.example/library?api-key=synthetic-token-value#sig=1',
  );
  expect(leaked).toEqual({ ok: false, error: 'secret' });
  expect(JSON.stringify(leaked)).not.toContain('synthetic-token-value');
  expect(reviewQrDestination('https://files.example/library#token=abc')).toEqual({
    ok: false,
    error: 'secret',
  });
  expect(reviewQrDestination(`https://files.example/${'a'.repeat(QR_MAX_CHARS)}`)).toEqual({
    ok: false,
    error: 'length',
  });
});

it('offers only authorized launch addresses', () => {
  const choices = qrChoices([
    service(1, 'Biblioteca', 'https://docs.example/guides', [
      link(3, 'https://nas.example:8096/ui', 'LAN'),
      link(4, 'https://docs.example/guides?token=synthetic-token-value', 'Admin'),
    ]),
    service(2, 'Vazio', ''),
    service(5, 'Arquivo', 'ftp://files.example/library'),
    service(6, 'Credencial', 'https://user:secret@files.example/library'),
  ]);
  expect(choices).toEqual([
    { id: 'service:1', label: 'Biblioteca', destination: 'https://docs.example/guides' },
    { id: 'link:3', label: 'Biblioteca · LAN', destination: 'https://nas.example:8096/ui' },
  ]);
  expect(JSON.stringify(choices)).not.toContain('synthetic-token-value');
  expect(JSON.stringify(choices)).not.toContain('secret');
  expect(qrChoices([])).toEqual([]);
});

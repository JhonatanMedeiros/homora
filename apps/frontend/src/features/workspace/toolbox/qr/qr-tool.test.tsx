// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import type { Service, ServiceLink } from '@homora/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { discardToolSession } from '../tool-session';
import { decodeQrPng, decodeQrSvg } from './qr-test-raster';
import QrTool from './qr-tool';

const link = (id: number, url: string, name: string): ServiceLink => ({
  id,
  url,
  name,
  openTarget: null,
  type: null,
});

function service(id: number, name: string, url: string, links?: ServiceLink[]): Service {
  return { id, name, url, category: 'Files', description: '', links };
}

const services = [
  service(1, 'Biblioteca', 'https://docs.example/guides', [
    link(3, 'https://nas.example:8096/ui', 'LAN'),
  ]),
  service(2, 'Vazio', ''),
  service(5, 'Arquivo', 'ftp://files.example/library'),
];

afterEach(() => {
  cleanup();
  discardToolSession();
  vi.restoreAllMocks();
});

it('shows the destination before the code and decodes both downloads', async () => {
  const blobs: Blob[] = [];
  vi.spyOn(URL, 'createObjectURL').mockImplementation((value) => {
    if (value instanceof Blob) blobs.push(value);
    return 'blob:qr-test';
  });
  render(
    <MemoryRouter>
      <QrTool services={services} />
    </MemoryRouter>,
  );
  expect(screen.getByText('https://files.example/library')).toBeTruthy();
  expect(screen.queryByRole('img')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Gerar código' }));
  expect(screen.getByRole('img', { name: 'Código QR' })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Endereço'), {
    target: { value: 'https://docs.example/other' },
  });
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByText('https://docs.example/other')).toBeTruthy();
  fireEvent.click(screen.getByRole('combobox', { name: 'Serviço' }));
  expect(screen.queryByRole('option', { name: 'Vazio' })).toBeNull();
  expect(screen.queryByRole('option', { name: 'Arquivo' })).toBeNull();
  expect(screen.getByRole('option', { name: 'Biblioteca · LAN' })).toBeTruthy();
  fireEvent.click(screen.getByRole('option', { name: 'Biblioteca' }));
  const editor = screen.getByLabelText('Endereço');
  if (!(editor instanceof HTMLInputElement)) throw new TypeError('address');
  expect(editor.value).toBe('https://docs.example/guides');
  expect(screen.queryByRole('img')).toBeNull();
  expect(document.querySelector('a[href*="docs.example"]')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Gerar código' }));
  expect(screen.getByRole('img', { name: 'Código QR' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Baixar SVG' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Baixar PNG' }));
  const svg = blobs.find((blob) => blob.type === 'image/svg+xml');
  const png = blobs.find((blob) => blob.type === 'image/png');
  if (!svg || !png) throw new Error('missing download');
  expect(decodeQrSvg(await svg.text())).toBe('https://docs.example/guides');
  expect(decodeQrPng(new Uint8Array(await png.arrayBuffer()))).toBe('https://docs.example/guides');
  fireEvent.change(editor, {
    target: { value: 'https://files.example/library?token=synthetic-token-value' },
  });
  expect(screen.queryByRole('img')).toBeNull();
  expect(screen.getByRole('alert').textContent).not.toContain('synthetic-token-value');
  expect(editor.value).toContain('synthetic-token-value');
});

it('keeps manual entry when no service has an address', () => {
  render(
    <MemoryRouter>
      <QrTool services={[]} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole('combobox', { name: 'Serviço' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Endereço'), {
    target: { value: 'https://files.example/caf\u00E9' },
  });
  expect(screen.getByText('https://files.example/caf%C3%A9')).toBeTruthy();
  expect(screen.queryByRole('img')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Gerar código' }));
  expect(screen.getByRole('img', { name: 'Código QR' })).toBeTruthy();
});

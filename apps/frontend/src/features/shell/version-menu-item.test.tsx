// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@homora/ui/dropdown-menu';
import { VersionMenuItem } from './version-menu-item';
import type { Health } from '@homora/contracts';
import { healthStatus } from '@/test-api-responses';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function showVersion(fields: Partial<Health>, status = 200) {
  const body = healthStatus({ ...fields, ...(status === 503 ? { status: 'unhealthy' } : {}) });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status })));
  render(
    <DropdownMenu open>
      <DropdownMenuTrigger>Account</DropdownMenuTrigger>
      <DropdownMenuContent>
        <VersionMenuItem />
      </DropdownMenuContent>
    </DropdownMenu>,
  );
}

it('links the release even if the health endpoint reports an unhealthy status', async () => {
  showVersion({ version: '0.1.0', releaseTag: 'v0.1.0' }, 503);
  const link = await screen.findByRole('menuitem', { name: 'Versão 0.1.0' });
  expect(link.getAttribute('href')).toBe(
    'https://github.com/JhonatanMedeiros/homora/releases/tag/v0.1.0',
  );
  expect(link.getAttribute('rel')).toBe('noopener noreferrer');
});

it('shows the version without a release link when no matching release tag is available', async () => {
  showVersion({ version: '0.1.0', releaseTag: 'v0.2.0' });
  expect(await screen.findByText('Versão 0.1.0 · Build não identificado')).toBeTruthy();
  expect(screen.queryByRole('menuitem', { name: 'Versão 0.1.0' })).toBeNull();
});

it('shows the commit of a build without a release tag', async () => {
  showVersion({ version: '0.1.0', releaseTag: null, commit: 'a1b2c3d4e5f6' });
  expect(await screen.findByText('Versão 0.1.0 · Build a1b2c3d')).toBeTruthy();
});

it('does not show invalid commit data', async () => {
  showVersion({ version: '0.1.0', releaseTag: null, commit: 'unknown' });
  expect(await screen.findByText('Versão 0.1.0 · Build não identificado')).toBeTruthy();
});

it('does not render invalid version data', async () => {
  showVersion({ version: '../invalid', releaseTag: '../invalid' });
  await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(screen.queryByText(/Versão/)).toBeNull();
});

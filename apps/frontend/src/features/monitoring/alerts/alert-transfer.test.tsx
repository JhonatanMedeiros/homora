// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { AlertTransfer } from './alert-transfer';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('previews a portable rule and asks for confirmation before importing', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<(url: string, init?: RequestInit) => Promise<unknown>>()
    .mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          token: 'a'.repeat(64),
          rules: [{ index: 0, status: 'ready' }],
          choices: { monitors: [], groups: [], channels: [] },
        }),
    });
  vi.stubGlobal('fetch', fetchMock);
  render(<AlertTransfer monitors={[]} groups={[]} channels={[]} />);
  fireEvent.change(screen.getByLabelText('Paste alert rules JSON'), {
    target: {
      value: JSON.stringify({
        version: 1,
        rules: [{ priority: 1, enabled: true, selector: {}, action: { kind: 'discard' } }],
      }),
    },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Preview import' }));
  expect(await screen.findByText('Rule 1: Ready')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Import ready rules' }));
  expect(await screen.findByRole('alertdialog')).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

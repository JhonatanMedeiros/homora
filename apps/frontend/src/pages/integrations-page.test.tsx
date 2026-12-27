// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { connection } from '@/test-api-responses';
import { IntegrationsPage } from './integrations-page';

let testPasses: boolean;

beforeEach(() => {
  setLocale('en');
  testPasses = true;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const { pathname } = new URL(input, 'http://localhost');
      const saved = connection({ id: 1, type: 'openwrt', name: 'Router' });
      if (init?.method === 'POST' && pathname === '/api/connections')
        return Response.json(saved, { status: 201 });
      if (pathname === '/api/connections/1/test')
        return testPasses
          ? Response.json({ ok: true })
          : Response.json({ error: 'integration-unavailable' }, { status: 502 });
      return Response.json([]);
    }),
  );
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const Path = () => <output data-testid="path">{useLocation().pathname}</output>;
const path = () => screen.getByTestId('path').textContent;

async function connectFrom(state: object) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/manage/integrations', state }]}>
      <Path />
      <IntegrationsPage onImported={() => {}} />
    </MemoryRouter>,
  );
  const dialog = await screen.findByRole('dialog', { name: /OpenWrt/ });
  for (const field of dialog.querySelectorAll('input'))
    if (field.type !== 'checkbox' && field.type !== 'file')
      fireEvent.change(field, {
        target: { value: field.type === 'url' ? 'https://router.example' : 'synthetic' },
      });
}

it('opens the form the Network guide asked for and goes back once it is tested', async () => {
  await connectFrom({ connect: 'openwrt', from: 'network-guide' });
  fireEvent.click(screen.getByRole('button', { name: 'Save and test' }));
  await waitFor(() => expect(path()).toBe('/network'));
});

it('stays to fix the connection when its test fails', async () => {
  testPasses = false;
  await connectFrom({ connect: 'openwrt', from: 'network-guide' });
  fireEvent.click(screen.getByRole('button', { name: 'Save and test' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Save and test' })).toBeNull());
  expect(path()).toBe('/manage/integrations');
});

it('ignores a type that does not exist', async () => {
  render(
    <MemoryRouter
      initialEntries={[{ pathname: '/manage/integrations', state: { connect: 'toString' } }]}
    >
      <IntegrationsPage onImported={() => {}} />
    </MemoryRouter>,
  );
  await screen.findAllByRole('button', { name: 'Add connection' });
  expect(screen.queryByRole('dialog')).toBeNull();
});

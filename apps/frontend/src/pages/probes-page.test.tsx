// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import type { Probe } from '@homora/shared';
import { ProbesPage } from './probes-page';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const wan: Probe = {
  id: 7,
  name: 'WAN',
  address: 'http://1.1.1.1',
  checkType: 'ping',
  checkInterval: null,
  expectedStatus: null,
  checkMatch: null,
  allowPrivate: false,
  isPublic: false,
  connectivityReference: false,
  agent: null,
};

const oneUnavailable = {
  7: { status: 'unavailable', lastAttempt: null, reason: 'no-response' },
};

/** Serves `probes` and records every write; a failing write answers with the given body. */
function stub(
  probes: Probe[],
  failWith?: { status: number; body: unknown },
  statuses: Record<number, unknown> = oneUnavailable,
) {
  const writes: { url: string; method: string; body: unknown }[] = [];
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<unknown>>(
    async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      if (method !== 'GET') {
        writes.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
        if (failWith)
          return new Response(JSON.stringify(failWith.body), { status: failWith.status });
        if (method === 'DELETE') {
          probes.splice(0);
          return new Response(null, { status: 204 });
        }
        if (method === 'POST') probes.push({ ...wan, ...(writes.at(-1)!.body as object), id: 8 });
        return new Response(JSON.stringify(probes.at(-1) ?? wan), { status: 200 });
      }
      if (url.startsWith('/api/probes'))
        return new Response(JSON.stringify(probes), { status: 200 });
      if (url.startsWith('/api/service-status'))
        return new Response(JSON.stringify(statuses), { status: 200 });
      return new Response('{}', { status: 200 });
    },
  );
  vi.stubGlobal('fetch', fetchMock);
  return writes;
}

it('offers examples when nothing is monitored without a card, and starts the form from one', async () => {
  stub([]);
  render(<ProbesPage />, { wrapper: MemoryRouter });
  expect(
    await screen.findByText(
      /Nada é monitorado sem um card ainda|Nothing is monitored without a card yet/,
    ),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Internet \(ping 1\.1\.1\.1\)/ }));
  const dialog = await screen.findByRole('dialog');
  expect((within(dialog).getByLabelText(/Endereço|Address/) as HTMLInputElement).value).toBe(
    'http://1.1.1.1',
  );
  expect((within(dialog).getByLabelText(/Nome|Name/) as HTMLInputElement).value).toBe('Internet');
});

it('lists a probe with its state and address', async () => {
  stub([wan]);
  render(<ProbesPage />, { wrapper: MemoryRouter });
  const row = await screen.findByText('WAN');
  const item = row.closest('li')!;
  expect(within(item).getByText('http://1.1.1.1')).toBeTruthy();
  await waitFor(() => expect(within(item).getByText(/Fora do ar|Offline/)).toBeTruthy());
});

it('sends the form and shows the reason the server refused it', async () => {
  const writes = stub([], { status: 400, body: { code: 'invalid-probe-address' } });
  render(<ProbesPage />, { wrapper: MemoryRouter });
  fireEvent.click(await screen.findByRole('button', { name: /Internet \(ping 1\.1\.1\.1\)/ }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/Endereço|Address/), {
    target: { value: 'http://9.9.9.9' },
  });
  fireEvent.submit(dialog.querySelector('form')!);
  expect(
    await within(dialog).findByText(
      /Informe um endereço sem credenciais|Provide an address without credentials/,
    ),
  ).toBeTruthy();
  expect(writes[0]).toMatchObject({
    url: '/api/probes',
    method: 'POST',
    body: { name: 'Internet', address: 'http://9.9.9.9', checkType: 'ping', allowPrivate: false },
  });
});

it('saves a connectivity reference and opens that switch from the systemic hint', async () => {
  const reference = { ...wan, connectivityReference: true };
  const writes = stub([reference]);
  render(<ProbesPage />, { wrapper: MemoryRouter });
  const item = (await screen.findByText('WAN')).closest('li')!;
  expect(within(item).getByText(/Referência|Reference/)).toBeTruthy();
  fireEvent.click(within(item).getByRole('button', { name: /Editar WAN|Edit WAN/ }));
  const dialog = await screen.findByRole('dialog');
  const toggle = within(dialog).getByRole('switch', {
    name: /referência de conectividade|connectivity reference/i,
  });
  expect(toggle.getAttribute('aria-checked')).toBe('true');
  fireEvent.click(toggle);
  fireEvent.click(within(dialog).getByRole('button', { name: /Salvar sonda|Save probe/ }));
  await waitFor(() => expect(writes.some((write) => write.method === 'PUT')).toBe(true));
  expect(writes.find((write) => write.method === 'PUT')?.body).toMatchObject({
    connectivityReference: false,
  });
});

it('points at the reference switch when checks fail alike and none is marked', async () => {
  const down = { status: 'unavailable', lastAttempt: null, reason: 'no-response' };
  stub([wan], undefined, { 1: down, 2: down, 3: down });
  render(<ProbesPage />, { wrapper: MemoryRouter });
  fireEvent.click(
    await screen.findByRole('button', { name: /Escolher uma referência|Choose a reference/ }),
  );
  const dialog = await screen.findByRole('dialog');
  expect(
    within(dialog).getByRole('switch', {
      name: /referência de conectividade|connectivity reference/i,
    }),
  ).toBeTruthy();
});

it('asks before deleting and removes the probe', async () => {
  const writes = stub([wan]);
  render(<ProbesPage />, { wrapper: MemoryRouter });
  fireEvent.click(await screen.findByRole('button', { name: /Excluir WAN|Delete WAN/ }));
  const confirm = await screen.findByRole('alertdialog');
  expect(writes).toEqual([]);
  fireEvent.click(within(confirm).getByRole('button', { name: /Remover|Remove/ }));
  await waitFor(() =>
    expect(writes).toEqual([{ url: '/api/probes/7', method: 'DELETE', body: null }]),
  );
});

it('shows which agent checks a monitor and edits only its name and public flag', async () => {
  const fed: Probe = {
    ...wan,
    id: 9,
    name: 'NAS web',
    address: '',
    checkType: 'http',
    agent: { sourceId: 'b'.repeat(32), name: 'Branch office' },
  };
  const writes = stub([fed]);
  render(<ProbesPage />, { wrapper: MemoryRouter });
  const item = (await screen.findByText('NAS web')).closest('li')!;
  expect(
    within(item).getByText(
      /Verificada pelo agente Branch office|Checked by the agent Branch office/u,
    ),
  ).toBeTruthy();
  fireEvent.click(within(item).getByRole('button', { name: /Editar NAS web|Edit NAS web/u }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).queryByLabelText(/Endereço|Address/u)).toBeNull();
  expect(
    within(dialog).queryByRole('switch', {
      name: /referência de conectividade|connectivity reference/i,
    }),
  ).toBeNull();
  expect(within(dialog).getByText(/O agente Branch office|The agent Branch office/u)).toBeTruthy();
  fireEvent.change(within(dialog).getByLabelText(/Nome|Name/u), { target: { value: 'Storage' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /Salvar sonda|Save probe/u }));
  await waitFor(() => expect(writes).toHaveLength(1));
  expect(writes[0]).toMatchObject({
    url: '/api/probes/9',
    method: 'PUT',
    body: { name: 'Storage' },
  });
});

function Address() {
  return <output data-testid="address">{useLocation().search}</output>;
}

it('brings the linked probe into view and takes it out of the address', async () => {
  stub([wan]);
  render(
    <MemoryRouter initialEntries={[`/manage/probes?item=${wan.id}`]}>
      <ProbesPage />
      <Address />
    </MemoryRouter>,
  );
  const row = (await screen.findByText('WAN')).closest('li')!;
  await waitFor(() => expect(document.activeElement).toBe(row));
  expect(screen.getByTestId('address').textContent).toBe('');
});

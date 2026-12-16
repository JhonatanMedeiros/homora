// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AutoApprovalSettings } from './auto-approval-settings';
import { AutoApprovalRow } from '@/features/shell/alerts/auto-approval-row';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** Reads an empty policy and echoes what is saved, like the server. */
const policyServer = (_input: RequestInfo | URL, init?: RequestInit) =>
  Promise.resolve(
    init?.method === 'PUT' ? json(JSON.parse(String(init.body))) : json({ categories: [] }),
  );

it('starts off and saves a category a person turns on', async () => {
  const fetchMock = vi.fn<typeof fetch>(policyServer);
  vi.stubGlobal('fetch', fetchMock);
  render(<AutoApprovalSettings agentId="a1" scopes={['organization:propose']} />);
  const layout = await screen.findByRole('switch', { name: /^layout$/iu });
  await waitFor(() => expect(layout.hasAttribute('disabled')).toBe(false));
  expect(layout.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(layout);
  await waitFor(() => expect(layout.getAttribute('aria-checked')).toBe('true'));
  expect(fetchMock).toHaveBeenLastCalledWith('/api/agents/a1/auto-approval', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ categories: ['layout'] }),
  });
});

it('undoes an auto-approved change, or says why it cannot', async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(json({ code: 'revert-superseded' }, 409))
    .mockResolvedValue(json({ state: 'reverted', proposalId: 'p1' }));
  vi.stubGlobal('fetch', fetchMock);
  const onDone = vi.fn<() => void>();
  render(
    <ul>
      <AutoApprovalRow
        item={{
          id: 3,
          serviceName: 'bot',
          reason: 'group',
          proposalId: 'p1',
          readAt: null,
          confirmedAt: 0,
        }}
        when="now"
        busy={false}
        onDone={onDone}
        onRead={() => {}}
      />
    </ul>,
  );
  const undo = screen.getByRole('button', { name: /bot/u });
  fireEvent.click(undo);
  expect((await screen.findByRole('alert')).textContent).toMatch(/desfeit|undone automatically/iu);
  fireEvent.click(undo);
  await screen.findByRole('status');
  expect(fetchMock).toHaveBeenCalledWith('/api/proposals/p1/revert', { method: 'POST' });
  expect(onDone).toHaveBeenCalled();
});

it('saves a stop of the dial and keeps high-risk changes locked', async () => {
  const fetchMock = vi.fn<typeof fetch>(policyServer);
  vi.stubGlobal('fetch', fetchMock);
  render(<AutoApprovalSettings agentId="a2" scopes={['organization:propose']} />);
  const low = await screen.findByRole('radio', { name: /low-risk|baixo risco/iu });
  await waitFor(() => expect(low.hasAttribute('disabled')).toBe(false));
  fireEvent.click(low);
  await waitFor(() => expect(low.getAttribute('aria-checked')).toBe('true'));
  expect(fetchMock).toHaveBeenLastCalledWith(
    '/api/agents/a2/auto-approval',
    expect.objectContaining({
      body: JSON.stringify({ categories: ['organization', 'layout'] }),
    }),
  );
  expect(screen.getByText(/always asks you|sempre pergunta a você/iu)).toBeTruthy();
  expect(screen.getAllByText(/not in this agent|fora dos escopos/iu)).toHaveLength(2);
});

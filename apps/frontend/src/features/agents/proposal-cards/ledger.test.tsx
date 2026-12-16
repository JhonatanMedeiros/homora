// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { byDecision, mayUndo, revertedIds } from './ledger';
import { LedgerUndo } from './ledger-undo';
import type { Proposal } from '../identities/index';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const proposal = (id: string, extra: Partial<Proposal> = {}, diff: object = {}): Proposal => ({
  id,
  diff: JSON.stringify({ kind: 'managed', ...diff }),
  expiresAt: 0,
  state: 'approved',
  author: 'a1',
  ...extra,
});

describe('the ledger', () => {
  it('counts an undo only while it is in effect', () => {
    const undo = proposal('u', {}, { revertOf: 'p' });
    expect([...revertedIds([proposal('p'), undo])]).toEqual(['p']);
    const redo = proposal('r', {}, { revertOf: 'u' });
    expect([...revertedIds([proposal('p'), undo, redo])]).toEqual(['u']);
    const waiting = proposal('w', { state: 'pending' }, { revertOf: 'p' });
    expect([...revertedIds([proposal('p'), waiting])]).toEqual([]);
  });

  it('orders by decision and offers undo only for applied changes of Homora’s settings', () => {
    const list = [proposal('old', { createdAt: 1 }), proposal('new', { reviewedAt: 5 })];
    expect(list.sort(byDecision).map((row) => row.id)).toEqual(['new', 'old']);
    expect(mayUndo(proposal('p'))).toBe(true);
    expect(mayUndo(proposal('p', { state: 'rejected' }))).toBe(false);
    expect(mayUndo(proposal('p', {}, { kind: 'agent' }))).toBe(false);
  });
});

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
const ID = 'a'.repeat(32);

const server = (status: string) =>
  vi.fn<typeof fetch>((_input, init) =>
    Promise.resolve(
      json(init?.method === 'POST' ? { state: 'reverted', proposalId: 'p2' } : { status }),
    ),
  );

const confirm = () => screen.getAllByRole('button', { name: /^(undo|desfazer)$/iu }).at(-1)!;

describe('undo with its preview', () => {
  it('says on focus what undo would do, saving nothing', async () => {
    const fetchMock = server('superseded');
    vi.stubGlobal('fetch', fetchMock);
    render(<LedgerUndo id={ID} name="Rename" onUndone={() => {}} />);
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.focus(screen.getByRole('button', { name: /rename/iu }));
    await screen.findByText(/bloqueado|blocked/iu);
    expect(fetchMock.mock.calls.every(([, init]) => init?.method !== 'POST')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /rename/iu }));
    await waitFor(() => expect(confirm().hasAttribute('disabled')).toBe(true));
  });

  it('undoes a clean change after confirming', async () => {
    const fetchMock = server('clean');
    vi.stubGlobal('fetch', fetchMock);
    const onUndone = vi.fn<() => void>();
    render(<LedgerUndo id={ID} name="Rename" onUndone={onUndone} />);
    fireEvent.click(screen.getByRole('button', { name: /rename/iu }));
    await waitFor(() => expect(confirm().hasAttribute('disabled')).toBe(false));
    fireEvent.click(confirm());
    await waitFor(() => expect(onUndone).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith(`/api/proposals/${ID}/revert`, { method: 'POST' });
  });
});

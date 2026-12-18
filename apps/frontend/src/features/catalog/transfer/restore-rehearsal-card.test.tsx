// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { queryClient } from '@/lib/server-state';
import { RestoreRehearsalCard } from './restore-rehearsal-card';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const result = {
  verdict: 'not-ready',
  backupCreatedAt: null,
  components: [
    { id: 'file', status: 'ok', code: 'file-ok' },
    { id: 'key', status: 'missing', code: 'key-missing', counts: { sealed: 2 } },
    { id: 'pending', status: 'warning', code: 'pending-old', counts: { total: 3 } },
  ],
  pending: [{ kind: 'delivery:event', count: 3, oldestAt: Date.parse('2026-12-01T00:00:00Z') }],
};

function serve(list: object, rehearsal: object | number) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        String(url).endsWith('/backups')
          ? new Response(JSON.stringify(list))
          : typeof rehearsal === 'number'
            ? new Response('{}', { status: rehearsal })
            : new Response(JSON.stringify(rehearsal)),
      ),
    ),
  );
}

it('names the missing component and says nothing was changed', async () => {
  serve({ backups: [{ name: 'backup.sqlite', bytes: 2048, modifiedAt: Date.now() }] }, result);
  render(<RestoreRehearsalCard />);
  fireEvent.click(await screen.findByRole('button', { name: /backup\.sqlite/ }));
  const list = await screen.findByRole('list', {
    name: /resultado|result|components|componentes/i,
  });
  const key = within(list)
    .getAllByRole('listitem')
    .find((item) => /chave|key/i.test(item.textContent ?? ''))!;
  expect(key.textContent).toMatch(/ausente|missing/i);
  expect(screen.getByText(/não pode ser restaurada|cannot be restored/i)).toBeTruthy();
  expect(screen.getByText(/nada foi iniciado|nothing was started/i)).toBeTruthy();
});

it('explains when there is no copy next to the database and when the check fails', async () => {
  serve({ backups: [] }, result);
  render(<RestoreRehearsalCard />);
  expect(await screen.findByText(/nenhuma cópia|no backup copy/i)).toBeTruthy();
  cleanup();
  queryClient.clear();
  serve({ backups: [{ name: 'a.sqlite', bytes: 1, modifiedAt: 1 }] }, 500);
  render(<RestoreRehearsalCard />);
  fireEvent.click(await screen.findByRole('button', { name: /a\.sqlite/ }));
  expect(await screen.findByRole('alert')).toBeTruthy();
});

it('says why a second rehearsal was refused', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        String(url).endsWith('/backups')
          ? new Response(
              JSON.stringify({ backups: [{ name: 'a.sqlite', bytes: 1, modifiedAt: 1 }] }),
            )
          : new Response(JSON.stringify({ code: 'rehearsal-busy', error: 'busy' }), {
              status: 409,
            }),
      ),
    ),
  );
  render(<RestoreRehearsalCard />);
  fireEvent.click(await screen.findByRole('button', { name: /a\.sqlite/ }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/andamento|already running/i);
});

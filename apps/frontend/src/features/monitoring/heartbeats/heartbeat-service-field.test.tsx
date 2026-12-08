// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Dialog, DialogContent } from '@homora/ui/dialog';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { HeartbeatForm } from './heartbeat-form';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('lets an operator associate a heartbeat with a service without changing its schedule', async () => {
  setLocale('en');
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify([
            {
              id: 7,
              name: 'Application',
              category: 'Lab',
              url: 'https://example.test/',
              description: '',
            },
          ]),
          {
            status: 200,
          },
        ),
      ),
    ),
  );
  const onSave = vi.fn<() => Promise<void>>(() => Promise.resolve());
  render(
    <Dialog open>
      <DialogContent>
        <HeartbeatForm draft={null} onClose={() => {}} onSave={onSave} />
      </DialogContent>
    </Dialog>,
  );
  const select = screen.getByLabelText('Associated service (optional)');
  await waitFor(() => expect(select.hasAttribute('disabled')).toBe(false));
  fireEvent.keyDown(select, { key: 'ArrowDown' });
  fireEvent.click(await screen.findByRole('option', { name: 'Application · Lab' }));
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Backup' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save heartbeat' }));
  await waitFor(() =>
    expect(onSave).toHaveBeenCalledWith(
      null,
      expect.objectContaining({
        name: 'Backup',
        serviceId: 7,
        schedule: expect.objectContaining({ kind: 'interval', intervalMs: 3_600_000 }),
      }),
    ),
  );
});

// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Incident, IncidentUpdate } from '@homora/shared';
import { IncidentTimelineDialog } from './incident-timeline-dialog';
import { setLocale } from '@/i18n';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setLocale('pt-BR');
});

const automatic: Incident = {
  id: 7,
  serviceId: 1,
  startedAt: Date.parse('2026-11-30T10:00:00Z'),
  endedAt: null,
  reason: 'no-response',
  httpStatus: null,
  failedChecks: 3,
  origin: 'automatic',
};
const list = () => Promise.resolve(new Response(JSON.stringify({ updates: [] })));
const update = (patch: Partial<IncidentUpdate>): IncidentUpdate => ({
  id: 1,
  incidentId: 7,
  phase: 'investigating',
  message: 'Looking into it',
  isPublic: false,
  author: { kind: 'user', name: 'Admin' },
  createdAt: Date.parse('2026-11-30T10:05:00Z'),
  editedAt: null,
  deletable: true,
  ...patch,
});

it.each(['en', 'pt-BR'] as const)(
  'shows the monitor events and the updates as plain text, and warns when a measured incident is marked resolved in %s',
  async (locale) => {
    setLocale(locale);
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>().mockResolvedValue(
        new Response(
          JSON.stringify({
            updates: [
              update({ message: '<b>not bold</b>\nsecond line' }),
              update({
                id: 2,
                phase: 'resolved',
                author: { kind: 'agent', name: 'bot' },
                createdAt: Date.parse('2026-11-30T10:10:00Z'),
              }),
            ],
          }),
        ),
      ),
    );
    render(
      <IncidentTimelineDialog
        serviceId={1}
        incident={automatic}
        onClose={() => {}}
        onChanged={() => {}}
      />,
    );
    expect(await screen.findByText(/<b>not bold<\/b>/u)).toBeTruthy();
    expect(document.querySelector('b')).toBeNull();
    expect(screen.getByText(/checagens confirmaram|checks confirmed/iu)).toBeTruthy();
    expect(screen.getByText(/ainda falham|still fail/iu)).toBeTruthy();
    expect(screen.getByText(/Agente bot|Agent bot/u)).toBeTruthy();
  },
);

it('adds an update with the chosen phase and visibility, then reloads', async () => {
  setLocale('en');
  // The dialog loads the list, posts the update, then loads the list again.
  const fetcher = vi
    .fn<typeof fetch>()
    .mockImplementation(list)
    .mockImplementationOnce(list)
    .mockImplementationOnce(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ incident: automatic, update: update({ id: 3, isPublic: true }) }),
          { status: 201 },
        ),
      ),
    );
  vi.stubGlobal('fetch', fetcher);
  const onChanged = vi.fn<() => void>();
  render(
    <IncidentTimelineDialog
      serviceId={1}
      incident={automatic}
      onClose={() => {}}
      onChanged={onChanged}
    />,
  );
  const message = await screen.findByLabelText('Message');
  fireEvent.change(message, { target: { value: 'Disk replaced, watching' } });
  fireEvent.click(screen.getByRole('switch', { name: /public status page/iu }));
  fireEvent.click(screen.getByRole('button', { name: 'Add update' }));
  await waitFor(() => expect(onChanged).toHaveBeenCalled());
  const post = fetcher.mock.calls.find(([, init]) => init?.method === 'POST');
  expect(post?.[0]).toBe('/api/services/1/incidents/7/updates');
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    phase: 'investigating',
    message: 'Disk replaced, watching',
    isPublic: true,
  });
});

it('offers edit but not delete for the report of a manual incident', async () => {
  setLocale('en');
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ updates: [update({ deletable: false })] }))),
  );
  render(
    <IncidentTimelineDialog
      serviceId={1}
      incident={{ ...automatic, origin: 'manual', reason: 'manual', failedChecks: 0 }}
      onClose={() => {}}
      onChanged={() => {}}
    />,
  );
  expect(await screen.findByRole('button', { name: /^Edit the update/u })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Delete the update/u })).toBeNull();
  expect(screen.getByText(/can be edited, not deleted/u)).toBeTruthy();
  expect(screen.queryByText(/checks confirmed/u)).toBeNull();
});

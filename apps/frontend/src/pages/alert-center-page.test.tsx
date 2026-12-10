// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { AlertCenterPage } from './alert-center-page';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';

const delivery = {
  id: 21,
  channelId: 1,
  decisionId: 1,
  groupId: null,
  followUpId: null,
  channelName: 'Phone',
  kind: 'event',
  eventType: 'down',
  serviceName: 'Storage',
  state: 'accepted',
  attempts: 1,
  createdAt: 1000,
  finishedAt: 2000,
  lastError: null,
};
const decision = {
  id: 1,
  eventType: 'down',
  serviceName: 'Storage',
  severity: 'critical',
  monitorId: 1,
  groupId: null,
  ruleId: null,
  silenceId: null,
  openingDecisionId: null,
  outcome: 'routed',
  createdAt: 1000,
};

const responses = new Map<string, unknown>([
  ['/api/alerts/incidents?state=open&limit=20', { items: [], nextBefore: null }],
  ['/api/alerts/measurement-incidents?state=open&limit=20', { items: [], nextBefore: null }],
  ['/api/alerts/deliveries?limit=20', { items: [delivery], nextBefore: 20 }],
  [
    '/api/alerts/deliveries/retention',
    {
      maxAgeMs: 7776000000,
      maxEntries: 10000,
      removed: 0,
      removedByType: { deliveries: 0, decisions: 0, groups: 0, followUps: 0 },
    },
  ],
  [
    '/api/alerts/deliveries?limit=20&before=20',
    {
      items: [{ ...delivery, id: 19, state: 'uncertain', serviceName: 'Router' }],
      nextBefore: null,
    },
  ],
  [
    '/api/alerts/deliveries/21/attempts',
    [{ id: 1, attemptedAt: 1500, result: 'accepted', error: null }],
  ],
  ['/api/alerts/decisions?limit=20', { items: [decision], nextBefore: null }],
  [
    '/api/alerts/groups?limit=20',
    {
      items: [
        {
          id: 3,
          channelId: 1,
          channelName: 'Phone',
          state: 'closed',
          firstAt: 1000,
          lastAt: 2000,
          closesAt: 3000,
          count: 1,
        },
      ],
      nextBefore: null,
    },
  ],
  [
    '/api/alerts/groups/3/members?limit=20',
    {
      items: [
        {
          decisionId: 1,
          eventType: 'down',
          serviceName: 'Storage',
          at: '2026-12-08T12:00:00.000Z',
        },
      ],
      nextBefore: null,
    },
  ],
  [
    '/api/alerts/follow-ups?limit=20',
    {
      items: [
        {
          id: 1,
          decisionId: 1,
          incidentId: 1,
          channelId: 1,
          channelName: 'Phone',
          serviceName: 'Storage',
          step: 0,
          occurrence: 0,
          kind: 'reminder',
          deadlineAt: 2000,
          nextAttemptAt: 3000,
          state: 'delivered',
          reason: null,
        },
      ],
      nextBefore: null,
    },
  ],
]);

function stubHistory() {
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string) => Promise<unknown>>((url) =>
      Promise.resolve({ ok: true, json: () => Promise.resolve(responses.get(url)) }),
    ),
  );
}

function fetchWithOneIncidentFailure() {
  let fail = true;
  return vi.fn<(url: string) => Promise<unknown>>((url) => {
    if (url.startsWith('/api/alerts/incidents?') && fail) {
      fail = false;
      return Promise.reject(new Error('offline'));
    }
    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ items: [], nextBefore: null }),
    });
  });
}

function fetchWithAcknowledgement(incident: object) {
  let acknowledged = false;
  return vi.fn<(url: string, init?: RequestInit) => Promise<unknown>>((url) => {
    if (url.endsWith('/acknowledgement')) {
      acknowledged = true;
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({ incidentId: 7, actor: 'user:synthetic', acknowledgedAt: 2000 }),
      });
    }
    return Promise.resolve({
      ok: true,
      json: () =>
        Promise.resolve({
          items: url.startsWith('/api/alerts/incidents?') && !acknowledged ? [incident] : [],
          nextBefore: null,
        }),
    });
  });
}

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('shows the provider outcome, attempt history, paged results and routing decisions', async () => {
  setLocale('en');
  stubHistory();
  render(
    <MemoryRouter>
      <AlertCenterPage />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('radio', { name: 'Deliveries' }));
  expect(await screen.findByText('Service unavailable · Storage')).toBeTruthy();
  expect(screen.getByText('Accepted by provider')).toBeTruthy();
  expect(screen.getByText('Provider acceptance does not confirm final delivery.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Show attempts/u }));
  expect(await screen.findByText(/Accepted by provider/u, { selector: 'ol li' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(await screen.findByText('Service unavailable · Router')).toBeTruthy();
  expect(screen.getByText('Outcome unknown')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
  expect(await screen.findByText('Service unavailable · Storage')).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'Routing decisions' }));
  const item = (await screen.findByText('Service unavailable · Storage')).closest('li')!;
  expect(within(item).getByText('Routed')).toBeTruthy();
  expect(within(item).getByText('Critical')).toBeTruthy();
  expect(within(item).getByText(/Default routing/u)).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'Related notifications' }));
  expect(screen.getByText(/Grouping does not establish a cause/u)).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: 'Show related events' }));
  expect(await screen.findByText(/Service unavailable · Storage/u)).toBeTruthy();
  fireEvent.click(screen.getByRole('radio', { name: 'Follow-ups' }));
  expect(await screen.findByText('Reminder · Storage')).toBeTruthy();
  expect(screen.getByText('Accepted by provider')).toBeTruthy();
});

it('keeps load failures visible and retries to an empty history in Portuguese', async () => {
  setLocale('pt-BR');
  vi.stubGlobal('fetch', fetchWithOneIncidentFailure());
  render(
    <MemoryRouter>
      <AlertCenterPage />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Não foi possível carregar o histórico de alertas.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(await screen.findByText('Nenhum incidente corresponde a este estado.')).toBeTruthy();
});

it('acknowledges an open incident and explains that it remains unresolved', async () => {
  setLocale('en');
  const incident = {
    id: 7,
    monitorId: 2,
    monitorName: 'Synthetic probe',
    origin: 'automatic',
    startedAt: 1000,
    endedAt: null,
    acknowledgement: null,
  };
  const fetchMock = fetchWithAcknowledgement(incident);
  vi.stubGlobal('fetch', fetchMock);
  render(
    <MemoryRouter>
      <AlertCenterPage />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Synthetic probe')).toBeTruthy();
  expect(screen.getByText(/does not resolve the incident/u)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Acknowledge incident' }));
  await waitFor(() => expect(screen.queryByText('Synthetic probe')).toBeNull());
  expect(fetchMock).toHaveBeenCalledWith(
    '/api/alerts/incidents/7/acknowledgement',
    expect.objectContaining({ method: 'PUT' }),
  );
  expect(await screen.findByText('No incidents match this status.')).toBeTruthy();
});

// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { chooseSelectOption } from '@/test-select';
import { KnowledgePage } from './knowledge-page';

const resolution = {
  id: 7,
  incidentId: 3,
  monitor: { uid: 'm-1', id: 1, name: 'Media' },
  origin: 'automatic',
  startedAt: 1_000_000,
  endedAt: 1_060_000,
  reason: 'http_status',
  httpStatus: 502,
  cause: 'storage',
  diagnosis: '',
  solution: 'Remounted the media volume',
  prevention: '',
  author: { kind: 'user', name: 'Operator' },
  createdAt: 2_000_000,
  updatedAt: 2_000_000,
  version: 1,
};
const incident = {
  incidentId: 3,
  monitorId: 1,
  monitorName: 'Media',
  hasService: true,
  origin: 'automatic',
  startedAt: 1_000_000,
  endedAt: 1_060_000,
  reason: 'http_status',
  httpStatus: 502,
};

type Sent = { method: string; url: string; body: unknown };

/** Answers by path, keeping what was written. */
function serve(answers: Record<string, unknown>) {
  const sent: Sent[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    if (method !== 'GET')
      sent.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const answer = answers[`${method} ${url}`];
    if (answer === undefined) return new Response('{}', { status: 500 });
    return new Response(JSON.stringify(answer), {
      headers: { 'content-type': 'application/json' },
    });
  });
  return sent;
}

const show = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/manage/knowledge" element={<KnowledgePage />} />
        <Route path="/manage/knowledge/memory" element={<KnowledgePage />} />
        <Route path="/manage/knowledge/memory/:id" element={<KnowledgePage />} />
        <Route path="/manage/knowledge/incidents/:incidentId" element={<KnowledgePage />} />
        <Route path="/services/1" element={<p>service screen</p>} />
      </Routes>
    </MemoryRouter>,
  );

const lists = {
  'GET /api/knowledge/monitors': { monitors: [{ id: 1, uid: 'm-1', name: 'Media' }] },
  'GET /api/knowledge/undocumented': { incidents: [] },
};

afterEach(cleanup);

it('lists recorded solutions and filters them', async () => {
  setLocale('en');
  serve({
    ...lists,
    'GET /api/knowledge/resolutions': { resolutions: [resolution], nextCursor: null },
    'GET /api/knowledge/resolutions?cause=network': { resolutions: [], nextCursor: null },
  });
  show('/manage/knowledge');
  expect(await screen.findByText('Remounted the media volume')).toBeTruthy();
  expect(screen.getByRole('link', { name: /Open the solution for Media/ })).toBeTruthy();
  await chooseSelectOption('Cause', 'Network');
  expect(await screen.findByText(/No solution matches/)).toBeTruthy();
});

it('records a solution for a resolved incident and returns to where it came from', async () => {
  setLocale('en');
  const sent = serve({
    'GET /api/knowledge/incidents/3': { incident, resolution: null },
    'GET /api/knowledge/incidents/3/similar': { items: [] },
    'POST /api/knowledge/resolutions': resolution,
  });
  show('/manage/knowledge/incidents/3?from=%2Fservices%2F1');
  fireEvent.click(await screen.findByRole('button', { name: 'Record solution' }));
  const form = screen.getByRole('form', { name: 'Record solution' });
  const save = within(form).getByRole('button', { name: 'Save solution' });
  expect((save as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(within(form).getByLabelText('Solution'), {
    target: { value: 'Remounted the media volume' },
  });
  fireEvent.click(save);
  await waitFor(() =>
    expect(sent).toEqual([
      {
        method: 'POST',
        url: '/api/knowledge/resolutions',
        body: {
          incidentId: 3,
          cause: 'unknown',
          diagnosis: '',
          solution: 'Remounted the media volume',
          prevention: '',
        },
      },
    ]),
  );
  fireEvent.click(screen.getByRole('link', { name: 'Back' }));
  expect(screen.getByText('service screen')).toBeTruthy();
});

it('cancels without writing and never offers to record an open incident', async () => {
  setLocale('en');
  const sent = serve({
    'GET /api/knowledge/incidents/3': { incident, resolution: null },
    'GET /api/knowledge/incidents/4': {
      incident: { ...incident, incidentId: 4, endedAt: null },
      resolution: null,
    },
    'GET /api/knowledge/incidents/3/similar': {
      items: [
        {
          resolutionId: 7,
          incidentId: 2,
          monitor: resolution.monitor,
          startedAt: 500_000,
          endedAt: 560_000,
          reason: 'error-status',
          httpStatus: 502,
          cause: 'storage',
          excerpt: 'Remounted the media volume',
          matches: ['monitor', 'http-status'],
        },
      ],
    },
    'GET /api/knowledge/incidents/4/similar': { items: [] },
  });
  show('/manage/knowledge/incidents/3');
  expect(await screen.findByText('Same HTTP status')).toBeTruthy();
  expect(screen.getByText('Same monitor')).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: 'Record solution' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('form')).toBeNull();
  expect(sent).toEqual([]);
  cleanup();
  show('/manage/knowledge/incidents/4');
  expect(await screen.findByText(/still open/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Record solution' })).toBeNull();
});

it('asks before deleting and says that copies made from the text remain', async () => {
  setLocale('en');
  const sent = serve({
    'GET /api/knowledge/resolutions/7': resolution,
    'DELETE /api/knowledge/resolutions/7': { ok: true },
    'GET /api/knowledge/resolutions': { resolutions: [], nextCursor: null },
    ...lists,
  });
  show('/manage/knowledge/memory/7');
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(sent).toEqual([]);
  expect(dialog.textContent).toMatch(/runbook/i);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(sent.map((item) => item.method)).toEqual(['DELETE']));
  expect(await screen.findByText(/No solutions recorded yet/)).toBeTruthy();
});

it('shows a failed load with a way to try again', async () => {
  setLocale('en');
  serve({});
  show('/manage/knowledge/memory/7');
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
});

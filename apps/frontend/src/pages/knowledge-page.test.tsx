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
        <Route path="/manage/knowledge" element={<KnowledgePage view="library" />} />
        <Route path="/manage/knowledge/memory" element={<KnowledgePage view="memory" />} />
        <Route path="/manage/knowledge/insights" element={<KnowledgePage view="insights" />} />
        <Route path="/manage/knowledge/activity" element={<KnowledgePage view="activity" />} />
        <Route path="/manage/knowledge/memory/:id" element={<KnowledgePage view="resolution" />} />
        <Route
          path="/manage/knowledge/memory/:id/runbook"
          element={<KnowledgePage view="solution-runbook" />}
        />
        <Route
          path="/manage/knowledge/incidents/:incidentId"
          element={<KnowledgePage view="incident" />}
        />
        <Route
          path="/manage/knowledge/runbooks/new"
          element={<KnowledgePage view="new-runbook" />}
        />
        <Route path="/manage/knowledge/runbooks/:id" element={<KnowledgePage view="runbook" />} />
        <Route path="/manage/knowledge/runs/:id" element={<KnowledgePage view="run" />} />
        <Route path="/services/1" element={<p>service screen</p>} />
      </Routes>
    </MemoryRouter>,
  );

const lists = {
  'GET /api/knowledge/monitors': { monitors: [{ id: 1, uid: 'm-1', name: 'Media' }] },
  'GET /api/knowledge/undocumented': { incidents: [] },
};

const noRuns = {
  'GET /api/knowledge/runs?runbookId=5': { runs: [], nextCursor: null },
};
/** What the incident screen reads besides the incident itself. */
const checklists = (incidentId: number) => ({
  [`GET /api/knowledge/runs?incidentId=${String(incidentId)}`]: { runs: [], nextCursor: null },
  'GET /api/knowledge/runbooks': { runbooks: [], nextCursor: null },
  [`GET /api/knowledge/incidents/${String(incidentId)}/runbooks`]: { items: [] },
});

afterEach(cleanup);

it('lists recorded solutions and filters them', async () => {
  setLocale('en');
  serve({
    ...lists,
    'GET /api/knowledge/resolutions': { resolutions: [resolution], nextCursor: null },
    'GET /api/knowledge/resolutions?cause=network': { resolutions: [], nextCursor: null },
  });
  show('/manage/knowledge/memory');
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
    ...checklists(3),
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
    ...checklists(3),
    ...checklists(4),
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

const runbook = {
  id: 5,
  uid: 'book-5',
  title: 'Restart the proxy',
  purpose: 'Recover from 502',
  revision: 1,
  archivedAt: null,
  updatedAt: 2_000_000,
  stepCount: 1,
  monitors: [{ id: 1, name: 'Media' }],
  version: 1,
  createdAt: 2_000_000,
  content: {
    title: 'Restart the proxy',
    purpose: 'Recover from 502',
    applicability: '',
    instructions: [
      'Read the [guide](https://docs.example) and [this](javascript:alert(1)).',
      '![tracker](https://tracker.example/pixel.png)',
      '<img src="https://tracker.example/raw.png">',
      '```',
      'systemctl restart proxy',
      '```',
    ].join('\n\n'),
    steps: [{ id: 's1', title: 'Read the log', detail: '' }],
  },
  author: { kind: 'user', name: 'Operator' },
  references: [],
  referencedBy: [],
  runCount: 0,
  lastRunAt: null,
  outcomes: { helped: 0, 'not-helped': 0, inconclusive: 0, abandoned: 0 },
};

const run = {
  id: 9,
  runbookId: 5,
  title: 'Restart the proxy',
  revision: 1,
  incidentId: 3,
  startedBy: { kind: 'user', name: 'Operator' },
  startedAt: 2_000_000,
  endedAt: null,
  result: null,
  stepCount: 1,
  doneCount: 0,
  version: 1,
  notes: '',
  content: { ...runbook.content, instructions: '' },
  references: [],
  progress: [],
  incident,
  currentRevision: 2,
};

it('shows runbook Markdown without scripts, embeds or raw HTML', async () => {
  setLocale('en');
  serve({
    'GET /api/knowledge/runbooks/5': runbook,
    'GET /api/knowledge/runbooks/5/revisions': { revisions: [] },
    ...noRuns,
  });
  const { container } = show('/manage/knowledge/runbooks/5');
  expect(await screen.findByRole('link', { name: 'guide' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'this' })).toBeNull();
  expect(container.querySelector('img')).toBeNull();
  expect(screen.getByRole('button', { name: 'Copy code' })).toBeTruthy();
  expect(screen.getByText('systemctl restart proxy')).toBeTruthy();
});

it('creates a runbook with ordered steps and bound monitors', async () => {
  setLocale('en');
  const sent = serve({
    ...lists,
    'POST /api/knowledge/runbooks': runbook,
    'GET /api/knowledge/runbooks/5': runbook,
    'GET /api/knowledge/runbooks/5/revisions': { revisions: [] },
    ...noRuns,
  });
  show('/manage/knowledge/runbooks/new');
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Restart the proxy' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
  fireEvent.change(screen.getByLabelText('Step 1'), { target: { value: 'Second' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add step' }));
  fireEvent.change(screen.getByLabelText('Step 2'), { target: { value: 'First' } });
  fireEvent.click(screen.getByRole('button', { name: 'Move step 2 up' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Media' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save runbook' }));
  await waitFor(() =>
    expect(sent[0]?.body).toMatchObject({
      monitorIds: [1],
      content: { title: 'Restart the proxy', steps: [{ title: 'First' }, { title: 'Second' }] },
    }),
  );
});

it('explains why a runbook with runs cannot be deleted', async () => {
  setLocale('en');
  serve({
    'GET /api/knowledge/runbooks/5': { ...runbook, runCount: 2 },
    'GET /api/knowledge/runbooks/5/revisions': { revisions: [] },
    ...noRuns,
  });
  show('/manage/knowledge/runbooks/5');
  expect(await screen.findByText(/It has 2 checklist runs/)).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Delete' }) as HTMLButtonElement).disabled).toBe(true);
});

it('resumes a checklist and records a step and the outcome', async () => {
  setLocale('en');
  const sent = serve({
    'GET /api/knowledge/runs/9': run,
    'PUT /api/knowledge/runs/9/steps/s1': { ...run, version: 2 },
    'PUT /api/knowledge/runs/9/finish': {
      ...run,
      version: 3,
      endedAt: 2_100_000,
      result: 'helped',
    },
  });
  show('/manage/knowledge/runs/9');
  expect(await screen.findByText(/now at revision 2/)).toBeTruthy();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Read the log' }));
  await waitFor(() => expect(sent[0]?.body).toEqual({ done: true, note: '', version: 1 }));
  fireEvent.click(screen.getByRole('button', { name: 'Finish checklist' }));
  await waitFor(() => expect(sent.at(-1)?.body).toMatchObject({ result: 'helped' }));
});

it('drafts a runbook from the chosen parts of a solution, saving only after review', async () => {
  setLocale('en');
  const sent = serve({
    ...lists,
    ...noRuns,
    'GET /api/knowledge/resolutions/7': { ...resolution, diagnosis: 'Volume unmounted' },
    'GET /api/knowledge/runbooks': { runbooks: [], nextCursor: null },
    'POST /api/knowledge/runbooks': runbook,
    'GET /api/knowledge/runbooks/5': runbook,
    'GET /api/knowledge/runbooks/5/revisions': { revisions: [] },
  });
  show('/manage/knowledge/memory/7/runbook');
  fireEvent.click(await screen.findByRole('button', { name: 'Review the draft' }));
  expect((screen.getByLabelText('Instructions (Markdown)') as HTMLTextAreaElement).value).toBe(
    '## Solution\n\nRemounted the media volume',
  );
  expect(sent).toEqual([]);
  fireEvent.click(screen.getByRole('button', { name: 'Save runbook' }));
  await waitFor(() =>
    expect(sent[0]?.body).toMatchObject({ monitorIds: [1], sourceResolutionId: 7 }),
  );
});

const insights = {
  days: 30,
  from: 0,
  to: 1,
  automatic: { resolved: 4, documented: 1 },
  manual: { resolved: 0, documented: 0 },
  recurring: [
    {
      monitorId: 1,
      monitorName: 'Media',
      reason: 'error-status',
      httpStatus: 502,
      count: 3,
      documented: 1,
      latestIncidentId: 3,
    },
  ],
  runs: {
    total: 1,
    active: 0,
    outcomes: { helped: 1, 'not-helped': 0, inconclusive: 0, abandoned: 0 },
  },
  runbookUsage: [],
  staleRunbooks: [],
  duration: { withRun: { count: 1, meanMs: 600_000 }, withoutRun: { count: 0, meanMs: null } },
};

it('shows insights with sample sizes and links to the records behind them', async () => {
  setLocale('en');
  serve({ ...lists, 'GET /api/knowledge/insights?days=30': insights });
  show('/manage/knowledge/insights');
  expect(await screen.findByText(/1 of 4 resolved have a solution \(25%\)/)).toBeTruthy();
  expect(screen.getByText('No resolved incident in this period')).toBeTruthy();
  expect(screen.getByText('No incident to measure')).toBeTruthy();
  expect(screen.getByText(/10 ?min.*1 incident$/)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Open these records' }).getAttribute('href')).toContain(
    '/manage/knowledge/memory?days=30',
  );
});

it('lists runs in progress and the latest solutions and revisions', async () => {
  setLocale('en');
  serve({
    'GET /api/knowledge/runs': { runs: [], nextCursor: null },
    'GET /api/knowledge/changes': {
      changes: [
        {
          kind: 'runbook',
          id: 5,
          title: 'Restart the proxy',
          revision: 2,
          author: { kind: 'agent', name: 'helper' },
          at: 2_000_000,
        },
      ],
    },
  });
  show('/manage/knowledge/activity');
  expect(await screen.findByRole('link', { name: 'Restart the proxy, revision 2' })).toBeTruthy();
  expect(screen.getByText(/agent helper/)).toBeTruthy();
});

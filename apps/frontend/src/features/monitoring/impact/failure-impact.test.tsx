// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ImpactReport } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { FailureImpact } from './failure-impact';
import { FailureNotice } from './failure-notice';
import { IncidentCause } from './incident-cause';

const empty: ImpactReport = {
  generatedAt: 1,
  incidentId: null,
  failing: 0,
  unconfirmed: 0,
  causes: [],
  unexplained: [],
  unexplainedTotal: 0,
  unrelated: 0,
  nodes: [],
  gaps: ['unrecorded-relations'],
};
const node = (
  key: string,
  name: string,
  more: Partial<ImpactReport['nodes'][number]> = {},
): ImpactReport['nodes'][number] => ({
  key,
  type: 'service',
  name,
  state: 'down',
  serviceId: null,
  assetUid: null,
  ...more,
});
const report: ImpactReport = {
  ...empty,
  failing: 2,
  causes: [
    {
      id: 'equipment:equipment:a',
      kind: 'equipment',
      confidence: 'inferred',
      strength: 'possible',
      key: 'equipment:a',
      host: [],
      supporting: [{ code: 'failed-together', key: null, count: 2 }],
      contrary: [{ code: 'indicator-answered', key: 'monitor:9', count: null }],
      unknown: [{ code: 'link-undated', key: null, count: null }],
      affected: [
        {
          key: 'monitor:1',
          path: [{ relation: 'linked-to', key: 'equipment:a' }],
          host: [{ relation: 'linked-to', key: 'equipment:a' }],
        },
      ],
      affectedTotal: 2,
    },
  ],
  unexplained: [{ key: 'monitor:2', path: [], host: [] }],
  unexplainedTotal: 1,
  nodes: [
    node('equipment:a', 'Server', { type: 'equipment', assetUid: 'a' }),
    node('monitor:1', 'Wiki', { serviceId: 1 }),
    node('monitor:2', 'Lone probe', { type: 'probe', state: 'held' }),
    node('monitor:9', 'Server ping', { type: 'probe', state: 'up' }),
  ],
};

let body: ImpactReport | null;
beforeEach(() => {
  setLocale('en');
  body = empty;
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      body ? Response.json(body) : Response.json({ error: 'internal-error' }, { status: 500 }),
    ),
  );
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const show = () =>
  render(
    <MemoryRouter>
      <FailureImpact />
    </MemoryRouter>,
  );

it('says that nothing is failing', async () => {
  show();
  expect(await screen.findByText('Nothing is failing right now.')).toBeTruthy();
});

it('does not report quiet while Homora cannot measure', async () => {
  body = { ...empty, gaps: ['measurement-held'] };
  show();
  expect(await screen.findByText('No failure is confirmed.')).toBeTruthy();
  expect(screen.getByText(/some failures are held back/)).toBeTruthy();
  expect(screen.queryByText('Nothing is failing right now.')).toBeNull();
});

it.each(['stale-checks', 'stale-references'] as const)(
  'does not say nothing is failing with %s',
  async (gap) => {
    body = { ...empty, gaps: [gap] };
    show();
    expect(await screen.findByText('No failure is confirmed.')).toBeTruthy();
    expect(screen.queryByText('Nothing is failing right now.')).toBeNull();
  },
);

it('marks the cause as inferred and shows both sides, the way and what stays unexplained', async () => {
  body = report;
  show();
  expect(await screen.findByText('Possible cause (inferred)')).toBeTruthy();
  expect(screen.getByText('Equipment')).toBeTruthy();
  expect(screen.getByText('2 things on it failed within minutes of each other.')).toBeTruthy();
  expect(screen.getByText('Its availability indicator Server ping kept answering.')).toBeTruthy();
  expect(screen.getByText(/has no start date/)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Wiki' }).getAttribute('href')).toBe('/services/1');
  expect(screen.getAllByRole('link', { name: 'Server' })[0]!.getAttribute('href')).toBe(
    '/inventory/assets/a',
  );
  expect(screen.getByText('No recorded common cause: 1 failure')).toBeTruthy();
  expect(screen.getByText('Not judged: connectivity lost')).toBeTruthy();
  expect(screen.getByText(/changes no alert, incident or state/)).toBeTruthy();
});

it('offers to try again when the report cannot be read', async () => {
  body = null;
  setLocale('pt-BR');
  show();
  expect(await screen.findByText('Não foi possível ler o impacto das falhas.')).toBeTruthy();
  body = empty;
  fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(await screen.findByText('Nada está falhando agora.')).toBeTruthy();
});

it('does not offer an incident as the cause of itself', async () => {
  body = {
    ...report,
    incidentId: 4,
    causes: [{ ...report.causes[0]!, kind: 'dependency', key: 'monitor:1' }],
  };
  render(
    <MemoryRouter>
      <IncidentCause incidentId={4} serviceId={1} initially />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText('Other failures may follow from this one (inferred).'),
  ).toBeTruthy();
  expect(screen.queryByText(/Possible cause/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'All evidence' }));
  // The evidence stays, under the same words rather than as a cause of itself.
  expect(screen.getByText('2 things on it failed within minutes of each other.')).toBeTruthy();
  expect(screen.getAllByText('Other failures may follow from this one (inferred).')).toHaveLength(
    2,
  );
  expect(screen.queryByText(/Possible cause/)).toBeNull();
  expect(screen.queryByText('Failing dependency')).toBeNull();
});

it('does not offer the incident itself as a cause in the full report, probes included', async () => {
  // A probe has no service id: it is recognised by the key every monitor has.
  const self = { ...report.causes[0]!, id: 'dependency:monitor:2', key: 'monitor:2' };
  body = {
    ...report,
    incidentId: 4,
    causes: [{ ...self, kind: 'dependency' }, report.causes[0]!],
  };
  render(
    <MemoryRouter>
      <FailureImpact incidentId={4} monitorId={2} />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText('Other failures may follow from this one (inferred).'),
  ).toBeTruthy();
  expect(screen.queryByText('Failing dependency')).toBeNull();
  // The other cause is still offered as one, and the evidence of both stays.
  expect(screen.getAllByText('Possible cause (inferred)')).toHaveLength(1);
  expect(screen.getAllByText('2 things on it failed within minutes of each other.')).toHaveLength(
    2,
  );
});

const notice = () =>
  render(
    <MemoryRouter>
      <FailureNotice />
    </MemoryRouter>,
  );

it('does not call failing now what is held back or not checked lately', async () => {
  body = {
    ...report,
    failing: 2,
    unconfirmed: 2,
    nodes: [
      node('monitor:1', 'Wiki', { serviceId: 1, state: 'unknown' }),
      node('monitor:2', 'Lone probe', { type: 'probe', state: 'held' }),
    ],
  };
  notice();
  expect(
    await screen.findByText('2 failures not confirmed now: held back or not checked lately.'),
  ).toBeTruthy();
  expect(screen.queryByText(/failing now/)).toBeNull();
  expect(screen.queryByText(/Possible cause/)).toBeNull();
});

it('names as many as it counts', async () => {
  body = { ...report, failing: 2, unconfirmed: 1 };
  notice();
  expect(await screen.findByRole('heading', { name: '1 failing now' })).toBeTruthy();
  // The equipment is down through an indicator, which is one of the monitors and not another.
  expect(screen.getByText('Wiki')).toBeTruthy();
  expect(screen.queryByText('Server, Wiki')).toBeNull();
  expect(
    screen.getByText('1 failure not confirmed now: held back or not checked lately.'),
  ).toBeTruthy();
});

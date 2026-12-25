// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { IncidentInvestigationDialog } from './incident-investigation-dialog';
import { service } from '@/test-api-responses';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('shows cited facts, a qualified hypothesis, missing data and proposed next steps', async () => {
  const at = '2026-01-01T12:00:00Z';
  const base = {
    version: 1,
    subject: { type: 'monitor', id: '1' },
    evaluatedAt: at,
    link: null,
    attributes: {},
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        url.startsWith('/api/inventory/impact')
          ? Response.json({
              generatedAt: 1,
              incidentId: 1,
              failing: 1,
              unconfirmed: 0,
              causes: [],
              unexplained: [],
              unexplainedTotal: 0,
              unrelated: 0,
              nodes: [],
              gaps: [],
            })
          : url === '/api/services'
            ? new Response(JSON.stringify([service({ id: 1, name: 'Synthetic service' })]))
            : new Response(
                JSON.stringify({
                  incidentId: 1,
                  monitorId: 1,
                  from: at,
                  to: at,
                  truncated: false,
                  evidence: {
                    version: 1,
                    evaluatedAt: at,
                    items: [
                      {
                        ...base,
                        id: 'incident:1:opened',
                        kind: 'fact',
                        source: 'monitor-incident',
                        observedAt: at,
                        freshness: 'historical',
                        confidence: 'confirmed',
                        summary: 'event',
                        attributes: { event: 'opened' },
                      },
                      {
                        ...base,
                        id: 'incident:2:overlap',
                        kind: 'fact',
                        source: 'monitor-incident',
                        observedAt: at,
                        freshness: 'historical',
                        confidence: 'confirmed',
                        summary: 'event',
                        attributes: { event: 'overlap' },
                      },
                      {
                        ...base,
                        id: 'hypothesis:1',
                        kind: 'hypothesis',
                        source: 'temporal-correlation',
                        observedAt: null,
                        freshness: 'historical',
                        confidence: 'inferred',
                        summary: 'hypothesis',
                        evidenceIds: ['incident:1:opened', 'incident:2:overlap'],
                        attributes: { relatedIncidentId: 2, relatedMonitorId: 2, overlapCount: 2 },
                      },
                      {
                        ...base,
                        id: 'gap:1',
                        kind: 'unknown',
                        source: 'coverage-assessment',
                        observedAt: null,
                        freshness: 'unknown',
                        confidence: 'unknown',
                        summary: 'gap',
                        missing: ['root-cause', 'complete-history', 'hypotheses-truncated'],
                      },
                    ],
                  },
                }),
                { status: 200 },
              ),
      ),
    ),
  );
  render(<IncidentInvestigationDialog incidentId={1} onClose={() => {}} />);
  const dialog = await screen.findByRole('dialog');
  expect((await within(dialog).findAllByText(/Synthetic service/)).length).toBeGreaterThan(0);
  expect(await within(dialog).findByText(/coincidência de horários|timing alone/i)).toBeTruthy();
  expect(
    await within(dialog).findByText(/não aponta uma causa|does not point to a cause/i),
  ).toBeTruthy();
  expect(within(dialog).getByText(/2 incidentes compartilham|2 incidents share/i)).toBeTruthy();
  expect(
    within(dialog).getByText(/somente cinco hipóteses|only five overlap hypotheses/i),
  ).toBeTruthy();
  expect(
    within(dialog)
      .getByRole('link', { name: /incident:1:opened/ })
      .getAttribute('href'),
  ).toBe('#evidence-incident:1:opened');
  expect(within(dialog).getByText(/causa raiz é desconhecida|root cause is unknown/i)).toBeTruthy();
  expect(
    within(dialog).getByText(/verifique as dependências|verify relevant dependencies/i),
  ).toBeTruthy();
});

it('does not offer the incident own monitor as its cause in the report', async () => {
  const at = '2026-01-01T12:00:00Z';
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.startsWith('/api/services')) return Response.json([]);
      if (!url.startsWith('/api/inventory/impact'))
        return Response.json({
          incidentId: 3,
          monitorId: 7,
          from: at,
          to: at,
          truncated: false,
          evidence: { version: 1, evaluatedAt: at, items: [] },
        });
      return Response.json({
        generatedAt: 1,
        incidentId: 3,
        failing: 1,
        unconfirmed: 0,
        causes: [
          {
            id: 'dependency:monitor:7',
            kind: 'dependency',
            confidence: 'inferred',
            strength: 'probable',
            key: 'monitor:7',
            host: [],
            supporting: [{ code: 'dependency-failed', key: 'monitor:7', count: null }],
            contrary: [],
            unknown: [],
            affected: [],
            affectedTotal: 0,
          },
        ],
        unexplained: [],
        unexplainedTotal: 0,
        unrelated: 0,
        nodes: [
          {
            key: 'monitor:7',
            type: 'probe',
            name: 'Synthetic probe',
            state: 'down',
            serviceId: null,
            assetUid: null,
          },
        ],
        gaps: [],
      });
    }),
  );
  render(
    <MemoryRouter>
      <IncidentInvestigationDialog incidentId={3} onClose={() => {}} />
    </MemoryRouter>,
  );
  const dialog = await screen.findByRole('dialog');
  expect(
    await within(dialog).findByText(/podem decorrer desta|may follow from this one/i),
  ).toBeTruthy();
  expect(within(dialog).queryByText(/Causa provável \(|Probable cause \(/)).toBeNull();
});

it('reports an unavailable incident instead of claiming no events', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })));
  render(<IncidentInvestigationDialog incidentId={1} onClose={() => {}} />);
  expect(await screen.findByRole('alert')).toBeTruthy();
});

it('rejects a malformed response instead of rendering untrusted evidence', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          incidentId: 1,
          monitorId: 1,
          from: null,
          to: null,
          truncated: false,
          evidence: {
            version: 1,
            evaluatedAt: '2026-01-01T12:00:00Z',
            items: [
              {
                id: 'incident:1:opened',
                version: 1,
                kind: 'fact',
                source: 'monitor-incident',
                subject: { type: 'monitor', id: '1' },
                observedAt: '2026-01-01T12:00:00Z',
                evaluatedAt: '2026-01-01T12:00:00Z',
                freshness: 'historical',
                confidence: 'confirmed',
                summary: 'Synthetic',
                link: 'javascript:alert(1)',
                attributes: { event: 'opened' },
              },
            ],
          },
        }),
        { status: 200 },
      ),
    ),
  );
  render(<IncidentInvestigationDialog incidentId={1} onClose={() => {}} />);
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.queryByRole('link', { name: /abrir detalhes|open service details/i })).toBeNull();
});

it('does not show the previous incident while a different one loads', async () => {
  const at = '2026-01-01T12:00:00Z';
  const first = {
    incidentId: 1,
    monitorId: 1,
    from: at,
    to: at,
    truncated: false,
    evidence: {
      version: 1,
      evaluatedAt: at,
      items: [
        {
          id: 'incident:1:opened',
          version: 1,
          kind: 'fact',
          source: 'monitor-incident',
          subject: { type: 'monitor', id: '1' },
          observedAt: at,
          evaluatedAt: at,
          freshness: 'historical',
          confidence: 'confirmed',
          summary: 'Synthetic',
          link: null,
          attributes: { event: 'opened' },
        },
      ],
    },
  };
  let finish: ((response: Response) => void) | undefined;
  const delayed = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      url === '/api/services'
        ? Promise.resolve(new Response('[]', { status: 200 }))
        : url.includes('/1/investigation')
          ? Promise.resolve(new Response(JSON.stringify(first), { status: 200 }))
          : delayed,
    ),
  );
  const { rerender } = render(<IncidentInvestigationDialog incidentId={1} onClose={() => {}} />);
  expect(await screen.findByText(/incidente iniciado|incident started/i)).toBeTruthy();
  rerender(<IncidentInvestigationDialog incidentId={2} onClose={() => {}} />);
  expect(screen.queryByText(/incidente iniciado|incident started/i)).toBeNull();
  expect(screen.getByRole('status')).toBeTruthy();
  finish?.(new Response('', { status: 404 }));
  expect(await screen.findByRole('alert')).toBeTruthy();
});

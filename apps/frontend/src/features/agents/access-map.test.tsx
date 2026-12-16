// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { accessDomains, hasAccess, proposalUsage, restReads } from './access-map';
import { AccessMap } from './access-map-view';
import { AgentUsage } from './agent-usage';
import type { ActivityEvent } from '@/features/monitoring/activity/activity-model';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const read = (id: number, agent: string, detail: string): ActivityEvent => ({
  id,
  createdAt: 0,
  kind: 'agent',
  action: 'rest-read',
  outcome: 'success',
  actor: { type: 'agent', name: 'bot', id: agent },
  detail,
  ipAddress: null,
  proposalId: null,
});
const events = [
  read(1, 'a1', '/api/v1/status'),
  read(2, 'a1', '/api/v1/status'),
  read(3, 'a2', '/x'),
];

describe('the access map', () => {
  it('lists every area, granted or not', () => {
    const domains = accessDomains(['services:read']);
    expect(domains.filter((entry) => hasAccess(entry)).map((entry) => entry.domain)).toEqual([
      'services',
    ]);
    expect(domains.find((entry) => entry.domain === 'inventory')?.read[0]?.granted).toBe(false);
  });

  it('counts only this agent’s proposals and REST reads', () => {
    const rows = ['approved', 'rejected', 'pending'].map((state, index) => ({
      id: String(index),
      diff: '{}',
      expiresAt: 0,
      state,
      author: index === 2 ? 'a2' : 'a1',
    }));
    expect(proposalUsage('a1', rows)).toEqual({ submitted: 2, approved: 1, rejected: 1 });
    expect(restReads('a1', events)).toEqual([['/api/v1/status', 2]]);
  });

  it('says in words which scopes are granted', () => {
    render(<AccessMap scopes={['services:read']} />);
    expect(screen.getByText(/^(Granted|Concedido):$/u)).toBeTruthy();
  });

  it('shows the recorded reads and says that MCP reads are not recorded', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() =>
        Promise.resolve(
          new Response(JSON.stringify({ events, nextBefore: null }), {
            headers: { 'content-type': 'application/json' },
          }),
        ),
      ),
    );
    render(<AgentUsage agentId="a1" proposals={[]} />);
    await screen.findByText('/api/v1/status');
    expect(screen.getByText(/MCP/u)).toBeTruthy();
  });
});

import { describe, expect, it } from 'vitest';
import { notificationSubject, notificationText } from './notification-i18n.js';
import { notificationEnglish, notificationPortuguese } from '@homora/i18n/notifications';
import type { ServiceStatus } from '../monitoring/index.js';
import type { NotificationEvent } from './notification-transitions.js';

const event: NotificationEvent = {
  event: 'up',
  service: { id: 1, name: 'Example', category: '' },
  status: 'available',
  reason: 'redirect',
  httpStatus: 302,
  latencyMs: 42,
  at: '2026-01-01T00:00:00.000Z',
  outageDurationMs: 3661000,
};

describe('notification text', () => {
  it('translates every monitoring reason in both languages', () => {
    const reasons: Record<ServiceStatus['reason'], true> = {
      responding: true,
      redirect: true,
      'login-required': true,
      'unexpected-status': true,
      'not-found': true,
      'error-status': true,
      reachable: true,
      'no-response': true,
      'destination-blocked': true,
      'content-mismatch': true,
      'cert-expired': true,
      'cert-invalid': true,
      'cert-expiring': true,
      maintenance: true,
      unchecked: true,
      'connectivity-lost': true,
      'heartbeat-ok': true,
      'heartbeat-missed': true,
      'heartbeat-failed': true,
      'heartbeat-runtime': true,
    };
    for (const reason of Object.keys(reasons) as ServiceStatus['reason'][]) {
      for (const [locale, translations] of [
        ['en', notificationEnglish],
        ['pt-BR', notificationPortuguese],
      ] as const) {
        expect(notificationText(locale, { ...event, reason })).toContain(translations[reason]);
      }
    }
  });

  it('shows available details and duration in the channel language', () => {
    expect(notificationText('pt-BR', event)).toBe(
      '✅ Homora · Serviço recuperado\nExample\nDetalhes: redirecionamento · HTTP 302\nTempo de resposta: 42 ms\nTempo indisponível: 1 h 1 min 1 s',
    );
    expect(notificationText('en', event)).toContain('Details: redirected · HTTP 302');
  });
});

it('announces a reported incident with its phase and message, never a measured detail', () => {
  const reported = {
    event: 'reported' as const,
    service: { id: 1, name: 'NAS', category: '' },
    status: null,
    reason: 'manual' as const,
    httpStatus: null,
    latencyMs: null,
    at: '2026-01-01T00:00:00.000Z',
    phase: 'investigating' as const,
    message: 'ISP outage',
  };
  expect(notificationText('en', reported)).toBe(
    '📣 Homora · Incident reported\nNAS\nStatus: Investigating\nISP outage',
  );
  expect(
    notificationText('pt-BR', {
      ...reported,
      event: 'reported-resolved',
      phase: 'resolved',
      message: 'Voltou',
      outageDurationMs: 90_000,
    }),
  ).toBe('✅ Homora · Incidente resolvido\nNAS\nSituação: Resolvido\nVoltou\nDuração: 1 min 30 s');
});

describe('remote agent silence', () => {
  const silent: NotificationEvent = {
    event: 'down',
    service: { id: 0, name: 'Branch office', category: '' },
    status: 'unavailable',
    reason: 'agent-silent',
    httpStatus: null,
    latencyMs: null,
    at: '2026-12-02T12:00:00.000Z',
    agent: { monitors: 7 },
  };

  it('names the agent and how many monitors it holds, in both languages', () => {
    expect(notificationSubject('en', silent)).toBe(
      'Homora: Branch office — Remote agent stopped reporting',
    );
    expect(notificationText('en', silent)).toBe(
      '🔴 Homora · Remote agent stopped reporting\nBranch office\nDetails: no report from the agent for 5 minutes\nMonitors: 7',
    );
    expect(
      notificationText('pt-BR', {
        ...silent,
        event: 'up',
        status: 'available',
        reason: 'agent-reporting',
      }),
    ).toBe(
      '✅ Homora · Agente remoto voltou a reportar\nBranch office\nDetalhes: relatórios recebidos\nMonitores: 7',
    );
  });
});

it('labels reported incidents accurately in email subjects without header injection', () => {
  const reported = {
    event: 'reported' as const,
    service: { id: 1, name: 'NAS\r\nBcc: bad@example.test', category: '' },
    status: null,
    reason: 'manual' as const,
    httpStatus: null,
    latencyMs: null,
    at: '2026-01-01T00:00:00.000Z',
    phase: 'investigating' as const,
    message: 'Investigating',
  };
  expect(notificationSubject('en', reported)).toBe(
    'Homora: NAS Bcc: bad@example.test — Incident reported',
  );
  expect(notificationSubject('pt-BR', { ...reported, event: 'reported-resolved' })).toBe(
    'Homora: NAS Bcc: bad@example.test — Incidente resolvido',
  );
});

it('describes capacity events with their metric, value and threshold in both languages', () => {
  const capacity = {
    event: 'capacity-critical' as const,
    service: { id: 0, name: 'Storage' },
    at: '2026-12-06T12:00:00.000Z',
    capacity: {
      eventId: 'event',
      incidentId: 'incident',
      metric: 'disk' as const,
      value: 92.5,
      threshold: 90,
    },
  };
  expect(notificationText('en', capacity)).toBe(
    'Homora · Capacity critical\nStorage\nDisk\nUsage: 92.5%\nThreshold: 90.0%',
  );
  expect(notificationText('pt-BR', capacity)).toBe(
    'Homora · Capacidade crítica\nStorage\nDisco\nUso: 92,5%\nLimite: 90,0%',
  );
  expect(notificationSubject('en', capacity)).toBe('Homora: Storage — Capacity critical');
});

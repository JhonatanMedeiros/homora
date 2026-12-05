// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ManagedProposalChange } from './managed-proposal-change';

afterEach(() => cleanup());

it('warns that allowing private addresses for new cards widens what Homora reaches', () => {
  render(
    <ManagedProposalChange
      diff={{
        kind: 'managed',
        change: { kind: 'service-defaults', change: { allowPrivate: true } },
        before: { allowPrivate: false },
      }}
    />,
  );
  expect(screen.getByText(/padrões de novos serviços|new service defaults/iu)).toBeTruthy();
  expect(screen.getByText(/rede privada\. isso amplia|widens what homora reaches/iu)).toBeTruthy();
});

it('does not warn when the proposal turns private addresses off', () => {
  render(
    <ManagedProposalChange
      diff={{
        kind: 'managed',
        change: { kind: 'service-defaults', change: { allowPrivate: false } },
        before: { allowPrivate: true },
      }}
    />,
  );
  expect(screen.queryByText(/isso amplia|widens what homora reaches/iu)).toBeNull();
});

it('labels alert thresholds and explains that only the listed widget fields change', () => {
  const { rerender } = render(
    <ManagedProposalChange
      diff={{
        kind: 'managed',
        change: {
          kind: 'monitor-settings',
          change: {
            serviceId: 1,
            failureThreshold: 5,
            recoveryThreshold: 2,
            degradedLatencyMs: 900,
          },
        },
      }}
    />,
  );
  expect(screen.getByText(/limites de alerta|alert thresholds/iu)).toBeTruthy();
  expect(
    screen.getByText(/falhas antes de um incidente|failed checks before an incident/iu),
  ).toBeTruthy();
  rerender(
    <ManagedProposalChange
      diff={{
        kind: 'managed',
        change: { kind: 'widget-config', change: { id: 7, config: { text: 'hello' } } },
      }}
    />,
  );
  expect(screen.getByText(/só os campos abaixo mudam|only the fields below change/iu)).toBeTruthy();
});

it('marks an agent report as notifying and a public note as making it public', () => {
  const { rerender } = render(
    <ManagedProposalChange
      diff={{
        kind: 'managed',
        change: {
          kind: 'incident-report',
          change: { serviceId: 1, phase: 'investigating', message: 'Outage' },
        },
      }}
    />,
  );
  expect(screen.getByText(/notifica seus canais|notifies your channels/iu)).toBeTruthy();
  expect(screen.queryByText(/torna isto público|makes this public/iu)).toBeNull();
  rerender(
    <ManagedProposalChange
      diff={{
        kind: 'managed',
        revertOf: 'abc123',
        change: {
          kind: 'incident-update',
          change: {
            serviceId: 1,
            incidentId: 2,
            phase: 'monitoring',
            message: 'x',
            isPublic: true,
          },
        },
      }}
    />,
  );
  expect(screen.getByText(/torna isto público|makes this public/iu)).toBeTruthy();
  expect(screen.queryByText(/adicionada de forma privada|added privately/iu)).toBeNull();
  expect(screen.getByText(/abc123/u)).toBeTruthy();
});

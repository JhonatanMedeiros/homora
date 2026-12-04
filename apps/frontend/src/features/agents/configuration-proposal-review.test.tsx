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
  expect(screen.getByText(/padrões de novos serviços|new service defaults/i)).toBeTruthy();
  expect(screen.getByText(/rede privada\. isso amplia|widens what homora reaches/i)).toBeTruthy();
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
  expect(screen.queryByText(/isso amplia|widens what homora reaches/i)).toBeNull();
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
  expect(screen.getByText(/limites de alerta|alert thresholds/i)).toBeTruthy();
  expect(
    screen.getByText(/falhas antes de um incidente|failed checks before an incident/i),
  ).toBeTruthy();
  rerender(
    <ManagedProposalChange
      diff={{
        kind: 'managed',
        change: { kind: 'widget-config', change: { id: 7, config: { text: 'hello' } } },
      }}
    />,
  );
  expect(screen.getByText(/só os campos abaixo mudam|only the fields below change/i)).toBeTruthy();
});

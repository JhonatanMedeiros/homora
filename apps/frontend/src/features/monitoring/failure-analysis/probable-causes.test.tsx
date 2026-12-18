// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Service } from '@homora/shared';
import { ProbableCauses } from './probable-causes';

const service = (id: number, name: string) => ({ id, name }) as Service;

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const expand = () => fireEvent.click(screen.getByRole('button', { expanded: false }));

it('renders nothing when no service is down', () => {
  const { container } = render(<ProbableCauses down={[]} impacts={new Map()} onOpen={() => {}} />);
  expect(container.firstChild).toBeNull();
});

it('says "likely" and opens the chosen service', () => {
  const onOpen = vi.fn<() => void>();
  const down = [service(1, 'Plex'), service(2, 'Jellyfin')];
  render(
    <ProbableCauses
      down={down}
      impacts={
        new Map([
          [1, 'guest-stopped'],
          [2, 'guest-stopped'],
        ])
      }
      onOpen={onOpen}
    />,
  );
  // Collapsed by default: only the summary line takes room on the Home.
  expect(screen.queryByRole('button', { name: /Plex/ })).toBeNull();
  expand();
  expect(screen.getAllByText(/Likely cause|Causa provável/).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: /Plex/ }));
  expect(onOpen).toHaveBeenCalledWith(down[0]);
});

it('offers to acknowledge or mute a cause, and to bring acknowledged services back', () => {
  const onAcknowledge = vi.fn<() => void>();
  const onShowAgain = vi.fn<() => void>();
  const down = [service(1, 'Plex'), service(2, 'Jellyfin')];
  const quiet = [service(3, 'Grafana')];
  render(
    <ProbableCauses
      down={down}
      quiet={quiet}
      impacts={new Map()}
      onOpen={() => {}}
      onAcknowledge={onAcknowledge}
      onShowAgain={onShowAgain}
    />,
  );
  expand();
  fireEvent.click(screen.getByRole('button', { name: 'Reconhecer' }));
  expect(onAcknowledge).toHaveBeenLastCalledWith(down);
  fireEvent.click(screen.getByRole('button', { name: 'Silenciar 1 h' }));
  expect(onAcknowledge).toHaveBeenLastCalledWith(down, 60);
  expect(screen.getByText(/Grafana/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Mostrar de novo' }));
  expect(onShowAgain).toHaveBeenCalledWith(quiet);
});

it('keeps a line for acknowledged services when nothing else is offline', () => {
  render(
    <ProbableCauses
      down={[]}
      quiet={[service(3, 'Grafana')]}
      impacts={new Map()}
      onOpen={() => {}}
    />,
  );
  expect(screen.getByText(/Reconhecidos: 1/)).toBeTruthy();
});

it('hangs services under their node and guest, and the others directly from the cause', () => {
  const onOpen = vi.fn<() => void>();
  const down = [service(1, 'Plex'), service(2, 'Jellyfin')];
  render(
    <ProbableCauses
      alwaysOpen
      down={down}
      impacts={new Map()}
      hostPaths={
        new Map([
          [
            1,
            {
              connectionId: 1,
              node: 'pve',
              nodeStatus: 'online',
              guest: { type: 'lxc', vmid: 101, name: 'media', status: 'stopped' },
            },
          ],
        ])
      }
      onOpen={onOpen}
    />,
  );
  const guest = screen.getByText('media').closest('li')!;
  expect(guest.textContent).toContain('CT 101');
  expect(guest.textContent).toContain('parado');
  expect(guest.textContent).toContain('Plex');
  expect(guest.textContent).not.toContain('Jellyfin');
  expect(screen.getByText('pve').closest('li')!.textContent).toContain('online');
  fireEvent.click(screen.getByRole('button', { name: /Jellyfin/ }));
  expect(onOpen).toHaveBeenCalledWith(down[1]);
});

it('draws no host level without Proxmox', () => {
  render(
    <ProbableCauses alwaysOpen down={[service(1, 'Plex')]} impacts={new Map()} onOpen={() => {}} />,
  );
  expect(screen.queryByText('Host')).toBeNull();
  expect(screen.getByRole('button', { name: /Plex/ })).toBeTruthy();
});

it('shows a compact cause and reveals its services and actions on request', () => {
  const onAcknowledge = vi.fn<(services: Service[], minutes?: number) => void>();
  const { container } = render(
    <ProbableCauses
      compact
      alwaysOpen
      down={[service(1, 'Plex')]}
      impacts={new Map()}
      onOpen={() => {}}
      onAcknowledge={onAcknowledge}
    />,
  );
  const summary = container.querySelector('summary')!;
  const details = summary.closest('details')!;
  expect(details.open).toBe(false);
  fireEvent.click(summary);
  expect(details.open).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Reconhecer' }));
  expect(onAcknowledge).toHaveBeenCalledWith([expect.objectContaining({ name: 'Plex' })]);
});

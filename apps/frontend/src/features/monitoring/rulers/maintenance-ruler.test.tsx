// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Service } from '@homora/shared';
import { MaintenanceRuler } from './maintenance-ruler';
import { RuleWeekRuler } from '@/features/monitoring/alerts/rule-editor/index';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const HOUR = 3_600_000;
const NOW = new Date(2026, 11, 16, 12).getTime();
const services = [{ id: 7, name: 'Plex' } as Service];
const inDays = (days: number) => ({
  id: 1,
  serviceId: 7,
  startsAt: NOW + days * 24 * HOUR,
  endsAt: NOW + days * 24 * HOUR + HOUR,
  note: '',
});

it('shows a later window only on the week, and opens its service', () => {
  const navigate = vi.fn<() => void>();
  render(
    <MaintenanceRuler windows={[inDays(3)]} now={NOW} services={services} navigate={navigate} />,
  );
  expect(screen.queryByRole('button', { name: /Plex/ })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: '7 dias' }));
  fireEvent.click(screen.getByRole('button', { name: /Abrir Plex.*Agendada:/ }));
  expect(navigate).toHaveBeenCalledWith('/services/7');
});

it('says whether now is inside the weekly hours, in their time zone', () => {
  vi.useFakeTimers({ now: Date.UTC(2026, 11, 16, 12) });
  const hours = [{ key: 1, day: 3, start: '09:00', end: '17:00' }];
  const view = render(<RuleWeekRuler windows={hours} timeZone="UTC" />);
  expect(screen.getByText(/12:00 em UTC: dentro/)).toBeTruthy();
  view.rerender(<RuleWeekRuler windows={hours} timeZone="Asia/Tokyo" />);
  expect(screen.getByText(/21:00 em Asia\/Tokyo: fora/)).toBeTruthy();
  view.rerender(<RuleWeekRuler windows={hours} timeZone="Nowhere" />);
  expect(screen.getByText(/fuso horário válido/)).toBeTruthy();
});

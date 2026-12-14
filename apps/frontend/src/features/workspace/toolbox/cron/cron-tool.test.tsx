// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { discardToolSession } from '../tool-session';
import CronTool from './cron-tool';

afterEach(() => {
  cleanup();
  discardToolSession();
});

it('shows the next heartbeat occurrence and the day-field rule', () => {
  render(
    <MemoryRouter>
      <CronTool services={[]} />
    </MemoryRouter>,
  );
  expect(screen.getByText(/2026-12-07T09:00:00\.000Z/)).toBeTruthy();
  expect(screen.getByText(/qualquer um dos dois coincide/)).toBeTruthy();
  expect(screen.getByText(/Domingo é 0/)).toBeTruthy();
});

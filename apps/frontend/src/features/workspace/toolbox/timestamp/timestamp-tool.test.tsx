// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { discardToolSession } from '../tool-session';
import TimestampTool from './timestamp-tool';

afterEach(() => {
  cleanup();
  discardToolSession();
});

it('converts the São Paulo example and waits for an offset when the hour repeats', () => {
  render(
    <MemoryRouter>
      <TimestampTool services={[]} />
    </MemoryRouter>,
  );
  expect(screen.getAllByText(/2024-06-15T18:00:00\.000Z/).length).toBeGreaterThan(0);
  expect(screen.getAllByText(/2024-06-15 15:00:00\.000 UTC-03:00/).length).toBeGreaterThan(0);
  fireEvent.change(screen.getByLabelText('Data e hora'), {
    target: { value: '2026-11-01T01:30:00' },
  });
  fireEvent.change(screen.getByLabelText('Fuso horário'), {
    target: { value: 'America/New_York' },
  });
  expect(screen.getByText(/acontece duas vezes/)).toBeTruthy();
  expect(screen.queryByText(/Milissegundos Unix:/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Usar UTC-05:00/ }));
  expect(screen.getByText(/2026-11-01T06:30:00\.000Z/)).toBeTruthy();
});

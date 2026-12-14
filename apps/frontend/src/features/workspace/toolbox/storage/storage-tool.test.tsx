// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { discardToolSession } from '../tool-session';
import StorageTool from './storage-tool';

afterEach(() => {
  cleanup();
  discardToolSession();
});

it('shows the exact byte count of the example beside the rounded binary size', () => {
  render(
    <MemoryRouter>
      <StorageTool services={[]} />
    </MemoryRouter>,
  );
  expect(screen.getByText('Dígitos exatos: 4000000000000')).toBeTruthy();
  expect(screen.getByText('≈ 3.638 TiB')).toBeTruthy();
  expect(screen.getByText('= 4 TB')).toBeTruthy();
  expect(screen.getByText(/Unidades decimais/)).toBeTruthy();
});

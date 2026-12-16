// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import { CompactBreakdown } from './compact-breakdown';

afterEach(cleanup);

it('renders proportional segments and highlights the matching row on hover', () => {
  setLocale('en');
  const { container } = render(
    <MemoryRouter>
      <CompactBreakdown
        title="Energy share"
        totalLabel="100 kWh"
        items={[
          { id: 'nas', label: 'NAS', value: 70, displayValue: '70 kWh' },
          { id: 'router', label: 'Router', value: 30, displayValue: '30 kWh' },
        ]}
      />
    </MemoryRouter>,
  );
  expect(screen.getByText('100 kWh')).toBeTruthy();
  const segment = container.querySelector('[data-breakdown-segment="nas"]')!;
  fireEvent.mouseEnter(segment);
  const row = container.querySelector<HTMLElement>('[data-breakdown-row="nas"]')!;
  expect(row.dataset.highlighted).toBe('true');
});

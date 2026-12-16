// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { setLocale } from '@/i18n';
import { ContentChanges } from './content-changes';
import { diffWords } from './word-diff';

afterEach(cleanup);

it('computes word-level inline additions and removals', () => {
  const result = diffWords('Restart nginx quickly', 'Reload nginx safely');
  expect(result.removed).toBe(2);
  expect(result.added).toBe(2);
  expect(result.tokens.some((t) => t.kind === 'removed' && t.text.includes('Restart'))).toBe(true);
  expect(result.tokens.some((t) => t.kind === 'added' && t.text.includes('Reload'))).toBe(true);
});

it('renders inline word diff by default and switches to side-by-side view', () => {
  setLocale('en');
  const base = {
    title: 'Restart DNS',
    purpose: 'Restore name resolution',
    applicability: 'Pi-hole down',
    instructions: 'Check logs first',
    steps: [{ title: 'Flush cache', detail: '' }],
  };
  const next = {
    ...base,
    instructions: 'Check logs then restart daemon',
  };
  const { container } = render(<ContentChanges before={base} after={next} />);
  expect(container.querySelector('[data-homora="inline-diff"]')).toBeTruthy();
  expect(container.querySelector('del')?.textContent).toContain('first');
  expect(container.querySelector('ins')?.textContent).toContain('then restart daemon');

  fireEvent.click(screen.getByRole('radio', { name: 'Side by side' }));
  expect(screen.getByText('Before')).toBeTruthy();
  expect(screen.getByText('After')).toBeTruthy();
});

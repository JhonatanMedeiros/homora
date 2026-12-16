// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CopyButton } from './copy-button';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('copies the value to clipboard and flips its accessible label to copied', async () => {
  const writeText = vi.fn<(value: string) => Promise<void>>().mockResolvedValue();
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });

  render(
    <CopyButton iconOnly text="https://homora.local" label="Copy URL" doneLabel="URL copied" />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Copy URL' }));
  expect(writeText).toHaveBeenCalledWith('https://homora.local');
  expect(await screen.findByRole('button', { name: 'URL copied' })).toBeTruthy();
});

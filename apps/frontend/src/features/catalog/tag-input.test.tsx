// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { TagInput } from './tag-input';

afterEach(cleanup);

it('splits pasted lists and flashes when a duplicate tag is submitted', () => {
  setLocale('en');
  const onChange = vi.fn<(tags: string[]) => void>();
  const { rerender } = render(<TagInput id="tags" value={['media']} onChange={onChange} />);

  const input = screen.getByRole('textbox');
  fireEvent.paste(input, {
    clipboardData: { getData: () => 'docker, infra\nmedia' },
  });

  expect(onChange).toHaveBeenCalledWith(['media', 'docker', 'infra']);
  expect(screen.getByRole('status').textContent).toContain('media');

  rerender(<TagInput id="tags" value={['media', 'docker']} onChange={onChange} />);
  fireEvent.change(input, { target: { value: 'docker' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(screen.getByRole('status').textContent).toContain('docker');
});

it('supports arrow navigation and backspace deletion across tag chips', () => {
  setLocale('en');
  const onChange = vi.fn<(tags: string[]) => void>();
  render(<TagInput id="tags" value={['one', 'two']} onChange={onChange} />);

  const input = screen.getByRole('textbox') as HTMLInputElement;
  input.focus();
  input.setSelectionRange(0, 0);
  fireEvent.keyDown(input, { key: 'ArrowLeft' });

  const removeTwo = screen.getByRole('button', { name: 'Remove tag two' });
  expect(document.activeElement).toBe(removeTwo);

  fireEvent.keyDown(removeTwo, { key: 'ArrowLeft' });
  const removeOne = screen.getByRole('button', { name: 'Remove tag one' });
  expect(document.activeElement).toBe(removeOne);

  fireEvent.keyDown(removeOne, { key: 'Backspace' });
  expect(onChange).toHaveBeenCalledWith(['two']);
});

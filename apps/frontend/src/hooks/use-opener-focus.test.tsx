// @vitest-environment happy-dom
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { useOpenerFocus } from './use-opener-focus';

afterEach(cleanup);

function Harness() {
  const [open, setOpen] = useState(false);
  const restore = useOpenerFocus(open);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Add
      </button>
      <ResponsiveDialog open={open} onOpenChange={setOpen} title="Pick" onCloseAutoFocus={restore}>
        <input aria-label="Search" autoFocus />
      </ResponsiveDialog>
    </>
  );
}

it('returns the focus to the button that opened a dialog with no trigger', async () => {
  render(<Harness />);
  const add = screen.getByRole('button', { name: 'Add' });
  add.focus();
  fireEvent.click(add);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Search')));
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
  await waitFor(() => expect(document.activeElement).toBe(add));
});

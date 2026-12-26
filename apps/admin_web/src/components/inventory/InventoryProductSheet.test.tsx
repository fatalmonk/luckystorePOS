import { useRef, useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InventoryProductSheet } from './InventoryProductSheet';

function SheetHarness({ editing }: { editing?: boolean }) {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>Open product</button>
      <InventoryProductSheet
        open={open}
        onRequestClose={() => setOpen(false)}
        title="Update Product"
        description="Rice"
        editing={editing}
        closeButtonRef={editing ? closeRef : undefined}
      >
        {editing
          ? <button ref={closeRef} type="button" onClick={() => setOpen(false)}>Close editor</button>
          : <p>Read only content</p>}
      </InventoryProductSheet>
    </div>
  );
}

describe('InventoryProductSheet', () => {
  it('closes from the built-in button and restores focus to the opener', async () => {
    render(<SheetHarness />);
    const trigger = screen.getByRole('button', { name: 'Open product' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = await screen.findByRole('dialog', { name: 'Update Product' });
    expect(dialog).toHaveTextContent('Read only content');
    expect(dialog).toHaveClass(
      'max-lg:border-l-0',
      'max-lg:data-[state=open]:slide-in-from-bottom',
      'max-lg:data-[state=open]:[--tw-enter-translate-x:0%]',
      'max-lg:data-[state=closed]:[--tw-exit-translate-x:0%]',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it('hides the built-in close control in editing mode and focuses the supplied close button', async () => {
    render(<SheetHarness editing />);
    const trigger = screen.getByRole('button', { name: 'Open product' });
    trigger.focus();
    fireEvent.click(trigger);

    await screen.findByRole('dialog', { name: 'Update Product' });
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
    const close = screen.getByRole('button', { name: 'Close editor' });
    await waitFor(() => expect(close).toHaveFocus());

    fireEvent.click(close);

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});

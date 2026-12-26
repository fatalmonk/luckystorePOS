import type { ComponentProps } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EditableCell } from './EditableCell';

function renderEditableCell(props: Partial<ComponentProps<typeof EditableCell>> = {}) {
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(
    <EditableCell
      value={40}
      type="currency"
      bdtLabel="Cost"
      onSave={onSave}
      {...props}
    />,
  );
  fireEvent.click(screen.getByRole('button'));
  return { onSave, input: screen.getByLabelText('Cost') as HTMLInputElement };
}

describe('EditableCell BDT editing', () => {
  it('uses a decimal currency input and saves the parsed number', async () => {
    const { onSave, input } = renderEditableCell();

    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveAttribute('inputmode', 'decimal');
    expect(input).toHaveValue('40');

    fireEvent.change(input, { target: { value: '45.50' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(45.5));
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(screen.queryByLabelText('Cost')).toBeNull());
  });

  it('rejects blank and malformed amounts without saving', () => {
    const { onSave, input } = renderEditableCell();

    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount.');
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: '1.234' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a non-negative amount with up to two decimal places.');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('applies the parent validator on Tab and Enter before saving', async () => {
    const { onSave, input } = renderEditableCell({
      validate: (value) => Number(value) > 50 ? 'Price cannot exceed MRP' : null,
    });

    fireEvent.change(input, { target: { value: '61' } });
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(screen.getByRole('alert')).toHaveTextContent('Price cannot exceed MRP');
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: '45' } });
    fireEvent.keyDown(input, { key: 'Tab' });
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(45));
  });
});

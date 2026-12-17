import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock supabase module
vi.mock('../supabase', () => {
  const mockRpc = vi.fn();

  return {
    supabase: {
      rpc: mockRpc,
    },
  };
});

import { createOrder } from '../orders';

const validInput = {
  orderNumber: 'LSO-20260101-ABCD1234',
  idempotencyKey: 'ea8a43b4-42bb-49f7-a4b5-6f3b603e7b0f',
  customerName: 'Karim Ahmed',
  customerPhone: '01712345678',
  customerAddress: '123 Test Road, Chittagong',
  paymentMethod: 'cod' as const,
  items: [{ id: '550e8400-e29b-41d4-a716-446655440000', name: 'Milk', price: 80, qty: 2 }],
  subtotal: 160,
  deliveryFee: 40,
  total: 200,
};

describe('createOrder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns created order on success', async () => {
    const { supabase } = await import('../supabase');
    (supabase.rpc as any).mockResolvedValue({
      data: { id: 'order-123', order_number: 'LSO-20260101-ABCD1234' },
      error: null,
    });

    const result = await createOrder(validInput);
    expect(result.id).toBe('order-123');
    expect(result.order_number).toBe('LSO-20260101-ABCD1234');
  });

  it('preserves the guest tracking capability returned by the order RPC', async () => {
    const { supabase } = await import('../supabase');
    (supabase.rpc as any).mockResolvedValue({
      data: {
        order: {
          id: 'order-guest',
          order_number: 'LSO-20260101-ABCD1234',
          trackingToken: validInput.idempotencyKey,
        },
        replayed: false,
      },
      error: null,
    });

    const result = await createOrder(validInput);

    expect(result.trackingToken).toBe(validInput.idempotencyKey);
  });

  it('throws on validation failure (invalid phone)', async () => {
    await expect(
      createOrder({ ...validInput, customerPhone: '12345' })
    ).rejects.toThrow();
  });

  it('throws on validation failure (empty items)', async () => {
    await expect(
      createOrder({ ...validInput, items: [] })
    ).rejects.toThrow();
  });

  it('throws on validation failure (empty order number)', async () => {
    await expect(
      createOrder({ ...validInput, orderNumber: '' })
    ).rejects.toThrow();
  });

  it('throws when RPC returns error', async () => {
    const { supabase } = await import('../supabase');
    (supabase.rpc as any).mockResolvedValue({
      data: null,
      error: { message: 'Insufficient stock for item xyz' },
    });

    await expect(createOrder(validInput)).rejects.toThrow('Insufficient stock');
  });

  it('passes Zod-validated data to RPC (not raw input)', async () => {
    const { supabase } = await import('../supabase');
    (supabase.rpc as any).mockResolvedValue({
      data: { id: 'order-456', order_number: 'LSO-20260101-ABCD1234' },
      error: null,
    });

    await createOrder(validInput);

    // Verify RPC was called
    expect(supabase.rpc).toHaveBeenCalledWith(
      'create_order_with_stock_idempotent',
      expect.objectContaining({
        p_order_number: 'LSO-20260101-ABCD1234',
        p_customer_name: 'Karim Ahmed',
        p_customer_phone: '01712345678',
        p_customer_address: '123 Test Road, Chittagong',
        p_items: validInput.items,
        p_subtotal: 160,
        p_delivery_fee: 40,
        p_total: 200,
        p_payment_method: 'cod',
      })
    );
  });

  it('sends canonical phone to the order RPC for new orders', async () => {
    const { supabase } = await import('../supabase');
    vi.mocked(supabase.rpc).mockResolvedValueOnce({
      data: { id: 'order-456', order_number: validInput.orderNumber }, error: null,
    } as never);
    await createOrder({ ...validInput, customerPhone: '+880 1712-345678' });
    expect(supabase.rpc).toHaveBeenCalledTimes(1);
    expect(supabase.rpc).toHaveBeenCalledWith('create_order_with_stock_idempotent', expect.objectContaining({
      p_customer_phone: '01712345678', p_idempotency_key: validInput.idempotencyKey,
    }));
  });

  it('replays a legacy international-format order with the same exact key and payload', async () => {
    const { supabase } = await import('../supabase');
    const rpc = vi.mocked(supabase.rpc);
    rpc.mockResolvedValueOnce({
      data: null, error: { code: 'P0001', message: 'Idempotency key replay payload mismatch' },
    } as never);
    rpc.mockResolvedValueOnce({
      data: { order: { id: 'legacy-order', order_number: validInput.orderNumber }, replayed: true }, error: null,
    } as never);
    const result = await createOrder(validInput);
    expect(result).toMatchObject({ id: 'legacy-order', replayed: true });
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls[1][1]).toEqual({ ...rpc.mock.calls[0][1], p_customer_phone: '+8801712345678' });
  });

  it('does not retry other errors or create a new identity', async () => {
    const { supabase } = await import('../supabase');
    const rpc = vi.mocked(supabase.rpc);
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'P0001', message: 'Insufficient stock' } } as never);
    await expect(createOrder(validInput)).rejects.toMatchObject({ message: 'Insufficient stock' });
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it('fails closed when both exact phone representations mismatch', async () => {
    const { supabase } = await import('../supabase');
    const rpc = vi.mocked(supabase.rpc);
    const error = { code: 'P0001', message: 'Idempotency key replay payload mismatch' };
    rpc.mockResolvedValueOnce({ data: null, error } as never).mockResolvedValueOnce({ data: null, error } as never);
    await expect(createOrder(validInput)).rejects.toMatchObject(error);
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls[1][1]).toEqual({ ...rpc.mock.calls[0][1], p_customer_phone: '+8801712345678' });
  });

  it('passes bKash to the order RPC', async () => {
    const { supabase } = await import('../supabase');
    (supabase.rpc as any).mockResolvedValue({
      data: { id: 'order-bkash', order_number: 'LSO-20260101-ABCD1234' },
      error: null,
    });

    await createOrder({ ...validInput, paymentMethod: 'bkash' });

    expect(supabase.rpc).toHaveBeenCalledWith(
      'create_order_with_stock_idempotent',
      expect.objectContaining({ p_payment_method: 'bkash' }),
    );
  });

  it('passes notes and deliverySlot as null when not provided', async () => {
    const { supabase } = await import('../supabase');
    (supabase.rpc as any).mockResolvedValue({
      data: { id: 'order-789', order_number: 'LSO-20260101-ABCD1234' },
      error: null,
    });

    await createOrder(validInput);

    expect(supabase.rpc).toHaveBeenCalledWith(
      'create_order_with_stock_idempotent',
      expect.objectContaining({
        p_notes: null,
        p_delivery_slot: null,
      })
    );
  });

  it('passes the validated idempotency key and unwraps replay metadata', async () => {
    const { supabase } = await import('../supabase');
    (supabase.rpc as any).mockResolvedValue({
      data: { order: { id: 'order-replayed', order_number: 'LSO-20260101-ABCD1234' }, replayed: true },
      error: null,
    });

    const result = await createOrder({ ...validInput, idempotencyKey: `  ${validInput.idempotencyKey}  ` });

    expect(result).toMatchObject({ id: 'order-replayed', replayed: true });
    expect(supabase.rpc).toHaveBeenCalledWith(
      'create_order_with_stock_idempotent',
      expect.objectContaining({ p_idempotency_key: validInput.idempotencyKey }),
    );
  });
});

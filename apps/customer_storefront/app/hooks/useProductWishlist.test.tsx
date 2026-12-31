import React, { type ReactNode } from 'react';
import { act, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../components/Toast';
import { getLocalWishlist } from '../lib/wishlistHelpers';
import { useProductWishlist } from './useProductWishlist';

const toggleWishlistItemServer = vi.fn();

vi.mock('../lib/wishlistHelpers', async () => {
  const actual = await vi.importActual<typeof import('../lib/wishlistHelpers')>('../lib/wishlistHelpers');
  return {
    ...actual,
    toggleWishlistItemServer: (...args: unknown[]) => toggleWishlistItemServer(...args),
  };
});

function wrapper({ children }: { children: ReactNode }) {
  return <ToastProvider>{children}</ToastProvider>;
}

describe('useProductWishlist', () => {
  beforeEach(() => {
    localStorage.clear();
    toggleWishlistItemServer.mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('keeps the optimistic local save when server sync fails and says it was saved on this device', async () => {
    toggleWishlistItemServer.mockRejectedValueOnce(new Error('sync failed'));
    const { result } = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });

    await act(async () => {
      await result.current.toggle();
    });

    expect(result.current.isWishlisted).toBe(true);
    expect(result.current.isPending).toBe(false);
    expect(getLocalWishlist()).toContain('p1');
    await waitFor(() => {
      expect(screen.getByText("Couldn't sync wishlist - saved Test Rice on this device")).toBeInTheDocument();
    });
  });

  it('keeps the local removal when server sync fails and says it was removed on this device', async () => {
    localStorage.setItem('lucky_wishlist_ids', JSON.stringify(['p1']));
    toggleWishlistItemServer.mockRejectedValueOnce(new Error('sync failed'));
    const { result } = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });

    await waitFor(() => expect(result.current.isWishlisted).toBe(true));

    await act(async () => {
      await result.current.toggle();
    });

    expect(result.current.isWishlisted).toBe(false);
    expect(result.current.isPending).toBe(false);
    expect(getLocalWishlist()).not.toContain('p1');
    await waitFor(() => {
      expect(screen.getByText("Couldn't sync wishlist - removed Test Rice on this device")).toBeInTheDocument();
    });
  });

  it('reports a local storage failure instead of claiming the item was saved on this device', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const { result } = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });

    await act(async () => {
      await result.current.toggle();
    });

    expect(toggleWishlistItemServer).not.toHaveBeenCalled();
    expect(result.current.isWishlisted).toBe(false);
    expect(result.current.isPending).toBe(false);
    await waitFor(() => {
      expect(screen.getByText("Couldn't save wishlist change for Test Rice on this device")).toBeInTheDocument();
    });
  });

  it('preserves an existing item and skips server sync when storage blocks removal', async () => {
    localStorage.setItem('lucky_wishlist_ids', JSON.stringify(['p1']));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const { result } = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });
    await waitFor(() => expect(result.current.isWishlisted).toBe(true));

    await act(async () => {
      await result.current.toggle();
    });

    expect(toggleWishlistItemServer).not.toHaveBeenCalled();
    expect(result.current.isWishlisted).toBe(true);
    expect(result.current.isPending).toBe(false);
    expect(getLocalWishlist()).toContain('p1');
    await waitFor(() => {
      expect(screen.getByText("Couldn't save wishlist change for Test Rice on this device")).toBeInTheDocument();
    });
  });

  it('ignores rapid repeated toggles while a sync is in flight', async () => {
    let resolveServer: (() => void) | undefined;
    toggleWishlistItemServer.mockReturnValueOnce(new Promise<void>((resolve) => {
      resolveServer = resolve;
    }));
    const { result } = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });
    let firstToggle!: Promise<void>;
    let secondToggle!: Promise<void>;

    await act(async () => {
      firstToggle = result.current.toggle();
      secondToggle = result.current.toggle();
      await Promise.resolve();
    });

    expect(toggleWishlistItemServer).toHaveBeenCalledTimes(1);
    expect(toggleWishlistItemServer).toHaveBeenCalledWith('p1', 'Test Rice', true);
    expect(result.current.isWishlisted).toBe(true);
    expect(result.current.isPending).toBe(true);

    await act(async () => {
      resolveServer?.();
      await Promise.all([firstToggle, secondToggle]);
    });

    expect(toggleWishlistItemServer).toHaveBeenCalledTimes(1);
    expect(result.current.isWishlisted).toBe(true);
    expect(result.current.isPending).toBe(false);
    expect(getLocalWishlist()).toEqual(['p1']);
  });

  it('lets a newer toggle after a failed sync control the final state', async () => {
    toggleWishlistItemServer
      .mockRejectedValueOnce(new Error('sync failed'))
      .mockResolvedValueOnce(undefined);
    const { result } = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });

    await act(async () => {
      await result.current.toggle();
    });

    expect(result.current.isWishlisted).toBe(true);
    expect(getLocalWishlist()).toContain('p1');

    await act(async () => {
      await result.current.toggle();
    });

    expect(toggleWishlistItemServer).toHaveBeenNthCalledWith(1, 'p1', 'Test Rice', true);
    expect(toggleWishlistItemServer).toHaveBeenNthCalledWith(2, 'p1', 'Test Rice', false);
    expect(result.current.isWishlisted).toBe(false);
    expect(result.current.isPending).toBe(false);
    expect(getLocalWishlist()).not.toContain('p1');
  });

  it('keeps overlapping syncs for different products independent', async () => {
    const resolvers = new Map<string, () => void>();
    toggleWishlistItemServer.mockImplementation((productId: string) => new Promise<void>((resolve) => {
      resolvers.set(productId, resolve);
    }));
    const first = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });
    const second = renderHook(() => useProductWishlist('p2', 'Test Oil'), { wrapper });
    let firstToggle!: Promise<void>;
    let secondToggle!: Promise<void>;

    await act(async () => {
      firstToggle = first.result.current.toggle();
      secondToggle = second.result.current.toggle();
      await Promise.resolve();
    });

    expect(toggleWishlistItemServer).toHaveBeenCalledTimes(2);
    expect(first.result.current.isPending).toBe(true);
    expect(second.result.current.isPending).toBe(true);

    await act(async () => {
      resolvers.get('p1')?.();
      resolvers.get('p2')?.();
      await Promise.all([firstToggle, secondToggle]);
    });

    expect(first.result.current.isWishlisted).toBe(true);
    expect(second.result.current.isWishlisted).toBe(true);
    expect(getLocalWishlist()).toEqual(expect.arrayContaining(['p1', 'p2']));
  });

  it('synchronizes duplicate same-page product instances', async () => {
    toggleWishlistItemServer.mockResolvedValue(undefined);
    const first = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });
    const second = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });

    await act(async () => {
      await first.result.current.toggle();
    });

    await waitFor(() => {
      expect(second.result.current.isWishlisted).toBe(true);
    });
  });

  it('shares pending state across duplicate instances to avoid overlapping server toggles', async () => {
    let resolveServer: (() => void) | undefined;
    toggleWishlistItemServer.mockReturnValueOnce(new Promise<void>((resolve) => {
      resolveServer = resolve;
    }));
    const first = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });
    const second = renderHook(() => useProductWishlist('p1', 'Test Rice'), { wrapper });

    await act(async () => {
      void first.result.current.toggle();
    });

    await waitFor(() => {
      expect(second.result.current.isWishlisted).toBe(true);
      expect(second.result.current.isPending).toBe(true);
    });

    await act(async () => {
      await second.result.current.toggle();
    });

    expect(toggleWishlistItemServer).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveServer?.();
    });

    await waitFor(() => {
      expect(first.result.current.isPending).toBe(false);
      expect(second.result.current.isPending).toBe(false);
    });
  });
});

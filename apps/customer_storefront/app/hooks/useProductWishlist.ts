'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  getLocalWishlist,
  saveLocalWishlist,
  toggleWishlistItemServer,
} from '../lib/wishlistHelpers';
import { useToast } from '../components/Toast';

const WISHLIST_EVENT = 'lucky-store:wishlist-change';
const pendingProductIds = new Set<string>();

interface WishlistChangeDetail {
  productId: string;
  isWishlisted: boolean;
  isPending?: boolean;
}

function notifyWishlistChange(detail: WishlistChangeDetail) {
  window.dispatchEvent(new CustomEvent<WishlistChangeDetail>(WISHLIST_EVENT, { detail }));
}

function writeWishlist(productId: string, isWishlisted: boolean): boolean {
  const list = getLocalWishlist();
  const next = isWishlisted
    ? Array.from(new Set([...list, productId]))
    : list.filter((id) => id !== productId);
  return saveLocalWishlist(next);
}

export function useProductWishlist(productId: string, productName: string) {
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    setIsWishlisted(getLocalWishlist().includes(productId));
    setIsPending(pendingProductIds.has(productId));

    const handleWishlistChange = (event: Event) => {
      const detail = (event as CustomEvent<WishlistChangeDetail>).detail;
      if (detail?.productId === productId) {
        setIsWishlisted(detail.isWishlisted);
        if (typeof detail.isPending === 'boolean') {
          setIsPending(detail.isPending);
        }
      }
    };

    window.addEventListener(WISHLIST_EVENT, handleWishlistChange);
    return () => window.removeEventListener(WISHLIST_EVENT, handleWishlistChange);
  }, [productId]);

  const toggle = useCallback(async () => {
    if (pendingProductIds.has(productId)) return;

    const nextState = !getLocalWishlist().includes(productId);
    pendingProductIds.add(productId);
    setIsPending(true);
    try {
      const savedLocally = writeWishlist(productId, nextState);
      const persistedState = savedLocally ? nextState : getLocalWishlist().includes(productId);
      setIsWishlisted(persistedState);
      notifyWishlistChange({ productId, isWishlisted: persistedState, isPending: true });

      if (!savedLocally) {
        showToast(`Couldn't save wishlist change for ${productName} on this device`);
      } else {
        try {
          await toggleWishlistItemServer(productId, productName, nextState);
          showToast(nextState ? `Saved ${productName} to wishlist` : `Removed ${productName} from wishlist`);
        } catch (error) {
          // Local-first: keep the guest/local state even when server sync fails,
          // and make the toast say exactly what persisted.
          console.error(error);
          showToast(
            nextState
              ? `Couldn't sync wishlist - saved ${productName} on this device`
              : `Couldn't sync wishlist - removed ${productName} on this device`,
          );
        }
      }
    } finally {
      pendingProductIds.delete(productId);
      setIsPending(false);
      notifyWishlistChange({
        productId,
        isWishlisted: getLocalWishlist().includes(productId),
        isPending: false,
      });
    }
  }, [productId, productName, showToast]);

  return {
    isWishlisted,
    isPending,
    toggle,
  };
}

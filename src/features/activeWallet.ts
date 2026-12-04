import { useSyncExternalStore } from 'react';

import type { WalletType } from '@/features/types';

/** Dompet yang sedang di depan di Beranda. Tombol + di dock mencatat ke dompet ini. */
export type WalletTarget = { wallet: WalletType; walletId?: string };

let current: WalletTarget | null = null;
const listeners = new Set<() => void>();

export function setActiveWallet(next: WalletTarget | null) {
  if (current?.wallet === next?.wallet && current?.walletId === next?.walletId) return;
  current = next;
  listeners.forEach((l) => l());
}

export function getActiveWallet() {
  return current;
}

export function useActiveWallet() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
    () => current,
    () => current,
  );
}

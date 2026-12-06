import { useSyncExternalStore } from 'react';

/**
 * Selama atur ulang password, Supabase sudah membuat sesi (kode sudah terverifikasi) tapi password belum diganti.
 * Penanda ini menahan gerbang di root layout supaya layar atur ulang tidak langsung diganti Beranda.
 */
let on = false;
const subs = new Set<() => void>();

export function setRecovering(v: boolean) {
  if (on === v) return;
  on = v;
  subs.forEach((f) => f());
}

export const useRecovering = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => on, () => false);

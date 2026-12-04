import AsyncStorage from '@react-native-async-storage/async-storage';
import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { friendlyError, isRetryable } from '@/features/errors';
import { queryClient } from '@/features/queryClient';
import { showToast } from '@/features/toast';
import type { Transaction } from '@/features/types';
import { isDuplicateKey, type QueuedTx } from '@/lib/offlineQueue';
import { supabase } from '@/lib/supabase';

/**
 * Mode offline: catatan yang gagal terkirim karena jaringan disimpan di HP (AsyncStorage)
 * lalu dikirim otomatis saat koneksi kembali. Id baris dibuat di HP, jadi kiriman ulang
 * tidak pernah menggandakan transaksi (duplikat = sudah sampai).
 */

const KEY = 'couplet.offlineQueue.v1';
const POLL_MS = 15_000;

type Item = QueuedTx & { uid: string; queuedAt: string };
type State = { items: Item[]; offline: boolean; sending: boolean };

let state: State = { items: [], offline: false, sending: false };
const listeners = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; listeners.forEach((l) => l()); };
const persist = () => AsyncStorage.setItem(KEY, JSON.stringify(state.items)).catch(() => {});

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useOffline = () => useSyncExternalStore(subscribe, () => state, () => state);

const toTx = (i: Item): Transaction => ({
  id: i.id, wallet_id: i.wallet_id, created_by: i.uid, kind: i.kind, amount: i.amount,
  category_slug: i.category_slug as Transaction['category_slug'], note: i.note, raw_input: i.raw_input ?? null,
  source: i.source ?? 'manual', transfer_id: null, occurred_at: i.occurred_at, created_at: i.queuedAt,
});

/** Catatan milik `uid` yang masih antre, berbentuk Transaction supaya bisa tampil di daftar. */
export function usePendingTx(uid: string | null): Transaction[] {
  const s = useOffline();
  return uid ? s.items.filter((i) => i.uid === uid).map(toTx) : EMPTY;
}
const EMPTY: Transaction[] = [];

export const isQueued = (id: string) => state.items.some((i) => i.id === id);

/** Buang dari antrean (Urungkan/hapus sebelum sempat terkirim). */
export function dequeue(id: string) {
  set({ items: state.items.filter((i) => i.id !== id) });
  void persist();
}

/**
 * Kirim satu baris; kalau jaringan putus, simpan di antrean dan tetap kembalikan
 * transaksinya supaya layar bisa menampilkan "tersimpan".
 */
export async function insertOrQueue(row: QueuedTx, uid: string): Promise<Transaction> {
  const item: Item = { ...row, uid, queuedAt: new Date().toISOString() };
  try {
    const { data, error } = await supabase.from('transactions').insert(row).select().single();
    if (error) throw error;
    if (state.offline) set({ offline: false });
    return data as Transaction;
  } catch (e) {
    if (isDuplicateKey(e)) return toTx(item);
    if (!isRetryable(e)) throw e;
    set({ items: [...state.items, item], offline: true });
    void persist();
    return toTx(item);
  }
}

/** Kirim semua antrean milik pengguna yang sedang masuk, berurutan. */
export async function flush() {
  if (state.sending) return;
  const uid = (await supabase.auth.getSession()).data.session?.user.id;
  const mine = state.items.filter((i) => i.uid === uid);
  if (!uid || !mine.length) return;
  set({ sending: true });
  let sent = 0;
  const failed: string[] = [];
  for (const item of mine) {
    const { uid: _u, queuedAt: _q, ...row } = item;
    const { error } = await supabase.from('transactions').insert(row).then((r) => r, (e) => ({ error: e }));
    if (error && !isDuplicateKey(error)) {
      if (isRetryable(error)) { set({ offline: true }); break; }
      failed.push(`${item.note}: ${friendlyError(error)}`);
    } else {
      sent += 1;
    }
    set({ items: state.items.filter((i) => i.id !== item.id) });
  }
  set({ sending: false });
  void persist();
  if (sent || failed.length) queryClient.invalidateQueries();
  if (sent) {
    set({ offline: false });
    showToast(sent === 1 ? 'Catatan offline sudah terkirim.' : `${sent} catatan offline sudah terkirim.`);
  }
  if (failed.length) showToast(`${failed.length} catatan offline ditolak server. ${failed[0]}`, undefined, 8000);
}

/** Saat terlihat offline: kirim antrean, atau cukup coba muat ulang untuk mengecek sinyal. */
function probe() {
  if (state.items.length) void flush();
  else if (state.offline) void queryClient.refetchQueries({ type: 'active' });
}

let started = false;
/** Dipasang sekali di root layout. Mengembalikan fungsi pembersih. */
export function startOffline() {
  if (started) return () => {};
  started = true;
  AsyncStorage.getItem(KEY)
    .then((raw) => {
      const saved = raw ? (JSON.parse(raw) as Item[]) : [];
      if (saved.length) { set({ items: saved }); void flush(); }
    })
    .catch(() => {});

  // Hasil query = sinyal koneksi paling jujur yang ada tanpa modul native tambahan
  const unQuery = queryClient.getQueryCache().subscribe((ev) => {
    if (ev.type !== 'updated') return;
    if (ev.action.type === 'error' && isRetryable(ev.action.error)) {
      if (!state.offline) set({ offline: true });
    } else if (ev.action.type === 'success' && state.offline) {
      set({ offline: false });
      if (state.items.length) void flush();
    }
  });
  // Web: browser memberi tahu langsung saat offline/online
  const unOnline = onlineManager.subscribe((online) => {
    set({ offline: !online });
    if (online) void flush();
  });
  const app = AppState.addEventListener('change', (s) => { if (s === 'active') probe(); });
  const timer = setInterval(() => { if (state.offline || state.items.length) probe(); }, POLL_MS);
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.onLine === false) set({ offline: true });

  return () => {
    started = false;
    unQuery(); unOnline(); app.remove(); clearInterval(timer);
  };
}

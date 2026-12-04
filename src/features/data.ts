import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { friendlyError } from '@/features/errors';
import { dequeue, insertOrQueue, isQueued, usePendingTx } from '@/features/offline';
import { queryClient } from '@/features/queryClient';
import { useUserId } from '@/features/session';
import { showToast } from '@/features/toast';
import type { Bill, CoupleInfo, Goal, GoalEntry, Profile, Transaction, TxKind, Wallet, WalletType } from '@/features/types';
import { toYmd } from '@/lib/bills';
import { startOfMonth, startOfNextMonth } from '@/lib/budget';
import { formatRupiah } from '@/lib/money';
import { mergePending, newId } from '@/lib/offlineQueue';
import { supabase } from '@/lib/supabase';
import type { CategorySlug } from '@/parser/categories';

const unwrap = <T,>({ data, error }: { data: T | null; error: unknown }): T => {
  if (error) throw error;
  return data as T;
};

export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// ───────────────────────── Queries ─────────────────────────
export function useProfile() {
  const uid = useUserId();
  return useQuery({
    queryKey: ['profile', uid],
    enabled: !!uid,
    queryFn: async () => {
      const read = async () =>
        unwrap(await supabase.from('profiles').select('*').eq('id', uid!).maybeSingle()) as Profile | null;
      const existing = await read();
      if (existing) return existing;
      // Akun dibuat sebelum database disiapkan → buat profil + dompet pribadi sekarang
      unwrap(await supabase.rpc('ensure_my_profile'));
      const created = await read();
      if (!created) throw new Error('profile_missing');
      return created;
    },
  });
}

export function useCouple() {
  const uid = useUserId();
  return useQuery({
    queryKey: ['couple', uid],
    enabled: !!uid,
    // Selama menunggu pasangan bergabung, cek berkala
    refetchInterval: (q) => (q.state.data && !q.state.data.partner ? 5000 : false),
    queryFn: async (): Promise<CoupleInfo | null> => {
      const members = unwrap(await supabase.from('couple_members').select('couple_id, user_id')) as
        { couple_id: string; user_id: string }[];
      if (!members.length) return null;
      const coupleId = members[0].couple_id;
      const couple = unwrap(
        await supabase.from('couples').select('invite_code, invite_code_expires_at').eq('id', coupleId).single(),
      ) as { invite_code: string | null; invite_code_expires_at: string | null };
      const profiles = unwrap(await supabase.from('profiles').select('*')) as Profile[];
      return {
        coupleId,
        inviteCode: couple.invite_code,
        inviteExpiresAt: couple.invite_code_expires_at,
        members: profiles,
        partner: profiles.find((p) => p.id !== uid) ?? null,
      };
    },
  });
}

export function useWallets() {
  const uid = useUserId();
  return useQuery({
    queryKey: ['wallets', uid],
    enabled: !!uid,
    queryFn: async () => {
      const rows = unwrap(await supabase.from('wallets').select('*').order('created_at')) as Wallet[];
      // Kolom is_main belum ada kalau migration Fase 3 belum dijalankan → anggap dompet utama
      const isMain = (w: Wallet) => w.is_main !== false;
      return {
        all: rows,
        byId: new Map(rows.map((w) => [w.id, w])),
        private: rows.find((w) => w.type === 'private' && isMain(w)) ?? null,
        shared: rows.find((w) => w.type === 'shared' && isMain(w)) ?? null,
        /** Dompet tambahan yang masih aktif (GoPay, DANA, bank, …) */
        extras: rows.filter((w) => !isMain(w) && !w.archived),
      };
    },
  });
}

/** Semua transaksi (pribadi milikku + bersama) di bulan tertentu. RLS menyaring sisanya. */
export function useMonthTransactions(month: Date) {
  const uid = useUserId();
  const pending = usePendingTx(uid);
  const from = startOfMonth(month).toISOString();
  const to = startOfNextMonth(month).toISOString();
  return useQuery({
    queryKey: ['transactions', uid, monthKey(month)],
    enabled: !!uid,
    // Catatan offline yang belum terkirim tetap terlihat & ikut terhitung
    select: pending.length ? (d: Transaction[]) => mergePending(d, pending, (t) => t.occurred_at >= from && t.occurred_at < to) : undefined,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('transactions')
          .select('*')
          .gte('occurred_at', startOfMonth(month).toISOString())
          .lt('occurred_at', startOfNextMonth(month).toISOString())
          .order('occurred_at', { ascending: false }),
      ) as Transaction[],
  });
}

/**
 * Riwayat untuk cek nominal janggal: bulan ini + bulan lalu (berbagi cache dengan Beranda & Laporan).
 * Kosong selama memuat, jadi peringatan hanya muncul setelah data ada.
 */
export function useAmountHistory(): Transaction[] {
  const [now] = useState(() => new Date());
  const cur = useMonthTransactions(now);
  const prev = useMonthTransactions(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  return [...(cur.data ?? []), ...(prev.data ?? [])].filter((t) => !t.transfer_id);
}

export type WalletsData = NonNullable<ReturnType<typeof useWallets>['data']>;

/** Ruang (bersama/pribadi) tempat sebuah transaksi berada. */
export const spaceOf = (wallets: WalletsData | undefined, walletId: string): WalletType =>
  wallets?.byId.get(walletId)?.type ?? 'private';

/** Saldo semua dompet yang boleh dilihat (saldo awal + pemasukan − pengeluaran). */
export function useWalletBalances() {
  const uid = useUserId();
  return useQuery({
    queryKey: ['balances', uid],
    enabled: !!uid,
    queryFn: async () => {
      const rows = unwrap(await supabase.rpc('wallet_balances')) as { wallet_id: string; balance: number }[];
      return new Map(rows.map((r) => [r.wallet_id, Number(r.balance)]));
    },
  });
}

/** Catatan terakhir milikku (untuk chip "Catat lagi" di layar Catat). */
export function useMyRecentTransactions() {
  const uid = useUserId();
  return useQuery({
    queryKey: ['transactions', uid, 'mine-recent'],
    enabled: !!uid,
    queryFn: async () =>
      unwrap(
        await supabase.from('transactions').select('*').eq('created_by', uid!)
          .order('occurred_at', { ascending: false }).limit(30),
      ) as Transaction[],
  });
}

/** Transaksi terbaru satu dompet (semua bulan). */
export function useWalletTransactions(walletId: string | undefined) {
  const uid = useUserId();
  const pending = usePendingTx(uid);
  return useQuery({
    queryKey: ['transactions', uid, 'wallet', walletId],
    enabled: !!uid && !!walletId,
    select: pending.length ? (d: Transaction[]) => mergePending(d, pending, (t) => t.wallet_id === walletId) : undefined,
    queryFn: async () =>
      unwrap(
        await supabase.from('transactions').select('*').eq('wallet_id', walletId!)
          .order('occurred_at', { ascending: false }).limit(100),
      ) as Transaction[],
  });
}

export function useGoals() {
  const uid = useUserId();
  return useQuery({
    queryKey: ['goals', uid],
    enabled: !!uid,
    queryFn: async () => {
      const goals = unwrap(await supabase.from('goals').select('*').eq('archived', false).order('created_at')) as Goal[];
      const entries = unwrap(
        await supabase.from('goal_entries').select('*').order('occurred_at', { ascending: false }),
      ) as GoalEntry[];
      const saved = new Map<string, number>();
      for (const e of entries) saved.set(e.goal_id, (saved.get(e.goal_id) ?? 0) + Number(e.amount));
      return { goals, entries, saved };
    },
  });
}

export function useBills() {
  const uid = useUserId();
  return useQuery({
    queryKey: ['bills', uid],
    enabled: !!uid,
    queryFn: async () =>
      unwrap(await supabase.from('bills').select('*').eq('active', true).order('next_due')) as Bill[],
  });
}

// ───────────────────────── Realtime ────────────────────────
/** Sinkron real-time: perubahan transaksi dari pasangan langsung muncul. */
export function useRealtimeSync() {
  const uid = useUserId();
  const qc = useQueryClient();
  useEffect(() => {
    if (!uid) return;
    const channel = supabase
      .channel(`tx-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, () => {
        qc.invalidateQueries({ queryKey: ['transactions'] });
        qc.invalidateQueries({ queryKey: ['balances'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wallets' }, () => {
        qc.invalidateQueries({ queryKey: ['wallets'] });
        qc.invalidateQueries({ queryKey: ['balances'] });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'goals' }, () => qc.invalidateQueries({ queryKey: ['goals'] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'goal_entries' }, () => qc.invalidateQueries({ queryKey: ['goals'] }))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bills' }, () => qc.invalidateQueries({ queryKey: ['bills'] }))
      .subscribe();
    // Tagihan otomatis yang sudah jatuh tempo dicatat saat app dibuka / kembali aktif
    const runBills = () => {
      const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return 'Asia/Jakarta'; } })();
      supabase.rpc('run_auto_bills', { p_today: toYmd(new Date()), p_tz: tz }).then(({ data }) => {
        if (typeof data === 'number' && data > 0) {
          qc.invalidateQueries({ queryKey: ['transactions'] });
          qc.invalidateQueries({ queryKey: ['bills'] });
          qc.invalidateQueries({ queryKey: ['balances'] });
        }
      });
    };
    runBills();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        qc.invalidateQueries();
        runBills();
      }
    });
    return () => {
      supabase.removeChannel(channel);
      sub.remove();
    };
  }, [uid, qc]);
}

// ───────────────────────── Mutations ───────────────────────
export function useUpdateProfile() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Pick<Profile, 'display_name' | 'avatar_emoji' | 'default_wallet'>>) =>
      unwrap(await supabase.from('profiles').update(patch).eq('id', uid!).select().single()),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] });
      qc.invalidateQueries({ queryKey: ['couple'] });
    },
  });
}

export function useCreateCouple() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => unwrap(await supabase.rpc('create_couple')),
    onSuccess: () => qc.invalidateQueries(),
  });
}

export function useJoinCouple() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => unwrap(await supabase.rpc('join_couple', { p_code: code })),
    onSuccess: () => qc.invalidateQueries(),
  });
}

export function useRegenerateInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => unwrap(await supabase.rpc('regenerate_invite_code')) as string,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['couple'] }),
  });
}

export type NewTransaction = {
  wallet_id: string;
  amount: number;
  kind: TxKind;
  category_slug: CategorySlug;
  note: string;
  raw_input?: string;
  source?: 'chat' | 'manual' | 'receipt';
  occurred_at?: string;
};

/** Simpan transaksi. Tanpa sinyal: masuk antrean di HP dan terkirim otomatis nanti. */
export function useAddTransaction() {
  const qc = useQueryClient();
  const uid = useUserId();
  return useMutation({
    // 'always': jangan ditahan React Query saat offline, antrean kita yang menangani
    networkMode: 'always',
    mutationFn: async (tx: NewTransaction) => {
      if (!uid) throw new Error('Sesi berakhir. Masuk lagi untuk mencatat.');
      return insertOrQueue({ ...tx, id: newId(), occurred_at: tx.occurred_at ?? new Date().toISOString() }, uid);
    },
    onSuccess: () => invalidateMoney(qc),
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    /** Pindah saldo dihapus berpasangan (sisi keluar & masuk). */
    networkMode: 'always',
    mutationFn: async (tx: string | Pick<Transaction, 'id' | 'transfer_id'>) => {
      const id = typeof tx === 'string' ? tx : tx.id;
      if (isQueued(id)) return dequeue(id); // belum pernah sampai server
      const q = supabase.from('transactions').delete();
      if (typeof tx !== 'string' && tx.transfer_id) unwrap(await q.eq('transfer_id', tx.transfer_id));
      else unwrap(await q.eq('id', typeof tx === 'string' ? tx : tx.id));
    },
    onSuccess: () => invalidateMoney(qc),
  });
}

/** Satu transaksi (untuk layar Ubah). RLS memastikan hanya yang boleh dilihat yang kembali. */
export function useTransaction(id: string | undefined) {
  return useQuery({
    queryKey: ['transactions', 'one', id],
    enabled: !!id,
    queryFn: async () =>
      unwrap(await supabase.from('transactions').select('*').eq('id', id!).maybeSingle()) as Transaction | null,
  });
}

export type TransactionPatch = Partial<Pick<Transaction, 'wallet_id' | 'kind' | 'amount' | 'category_slug' | 'note' | 'occurred_at'>>;

/** Ubah transaksi. Hanya kolom yang diizinkan grant; RLS: hanya pencatatnya. */
export function useUpdateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: TransactionPatch }) =>
      unwrap(await supabase.from('transactions').update(patch).eq('id', id).select().single()) as Transaction,
    onSuccess: () => invalidateMoney(qc),
  });
}

export function useUpdateBudget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ walletId, amount }: { walletId: string; amount: number }) =>
      unwrap(await supabase.from('wallets').update({ monthly_budget: amount }).eq('id', walletId).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wallets'] }),
  });
}

export const walletLabel = (t: WalletType) => (t === 'shared' ? 'Dompet Bersama' : 'Dompet Pribadi');

/**
 * Kembalikan transaksi yang baru dihapus (toast "Urungkan"). Dibuat ulang dengan isi yang sama;
 * id dan waktu dibuat baru. Pindah saldo tidak didukung (dibuat lewat RPC berpasangan).
 */
export async function restoreTransaction(tx: Transaction) {
  await insertOrQueue({
    id: newId(), wallet_id: tx.wallet_id, amount: tx.amount, kind: tx.kind, category_slug: tx.category_slug, note: tx.note,
    raw_input: tx.raw_input ?? undefined, source: tx.source === 'transfer' || tx.source === 'bill' ? undefined : tx.source,
    occurred_at: tx.occurred_at,
  }, tx.created_by);
  invalidateMoney(queryClient);
}

/** Kembalikan jatuh tempo tagihan (urungkan Bayar/Lewati). Bayar juga menghapus transaksinya. */
async function restoreBill(bill: Pick<Bill, 'id' | 'next_due'>, txId?: string) {
  if (txId) unwrap(await supabase.from('transactions').delete().eq('id', txId));
  unwrap(await supabase.from('bills').update({ next_due: bill.next_due }).eq('id', bill.id));
  invalidateMoney(queryClient);
  queryClient.invalidateQueries({ queryKey: ['bills'] });
}

const undoAction = (run: () => Promise<void>, done: string) => ({
  label: 'Urungkan',
  run: () => run().then(
    () => showToast(done, undefined, 2500),
    (e: unknown) => showToast(`Gagal mengurungkan: ${friendlyError(e)}`),
  ),
});

/** Toast setelah tagihan dibayar. `bill` = keadaan sebelum dibayar. */
export function toastBillPaid(bill: Pick<Bill, 'id' | 'name' | 'next_due'>, amount: number, txId: string, from?: string) {
  showToast(`${bill.name} ${formatRupiah(amount)} dibayar${from ? ` dari ${from}` : ''}.`,
    undoAction(() => restoreBill(bill, txId), 'Pembayaran dibatalkan.'));
}

/** Toast setelah tagihan dilewati bulan ini. `bill` = keadaan sebelum dilewati. */
export function toastBillSkipped(bill: Pick<Bill, 'id' | 'name' | 'next_due'>) {
  showToast(`${bill.name} dilewati bulan ini.`, undoAction(() => restoreBill(bill), 'Tagihan dikembalikan.'));
}

/** Toast setelah transaksi dihapus, dengan "Urungkan" (kecuali pindah saldo). */
export function toastDeleted(tx: Transaction) {
  if (tx.transfer_id) return showToast('Pindah saldo dihapus.');
  showToast('Transaksi dihapus.', {
    label: 'Urungkan',
    run: () => restoreTransaction(tx).then(
      () => showToast('Transaksi dikembalikan.', undefined, 2500),
      (e) => showToast(`Gagal mengembalikan: ${friendlyError(e)}`),
    ),
  });
}

function invalidateMoney(qc: Pick<ReturnType<typeof useQueryClient>, 'invalidateQueries'>) {
  qc.invalidateQueries({ queryKey: ['transactions'] });
  qc.invalidateQueries({ queryKey: ['balances'] });
}

// ───────────────────── Dompet tambahan ─────────────────────
export type NewWallet = { type: WalletType; name: string; emoji: string; provider: string; openingBalance: number };

export function useCreateWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (w: NewWallet) =>
      unwrap(await supabase.rpc('create_wallet', {
        p_type: w.type, p_name: w.name, p_emoji: w.emoji, p_provider: w.provider, p_opening_balance: w.openingBalance,
      })) as string,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wallets'] });
      qc.invalidateQueries({ queryKey: ['balances'] });
    },
  });
}

export function useUpdateWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: { id: string } & Partial<Pick<Wallet, 'name' | 'emoji' | 'opening_balance' | 'archived'>>) =>
      unwrap(await supabase.from('wallets').update(patch).eq('id', id).select().single()) as Wallet,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wallets'] });
      qc.invalidateQueries({ queryKey: ['balances'] });
    },
  });
}

export function useDeleteWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.rpc('delete_wallet', { p_wallet: id })) as 'archived' | 'deleted',
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wallets'] });
      qc.invalidateQueries({ queryKey: ['balances'] });
    },
  });
}

export function useTransfer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (t: { from: string; to: string; amount: number; note?: string }) =>
      unwrap(await supabase.rpc('transfer_funds', {
        p_from: t.from, p_to: t.to, p_amount: t.amount, p_note: t.note || null,
      })) as string,
    onSuccess: () => invalidateMoney(qc),
  });
}

// ───────────────────── Tabungan ─────────────────────
export function useCreateGoal() {
  const uid = useUserId();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (g: { type: WalletType; coupleId: string | null; name: string; emoji: string; target: number; targetDate: string | null }) =>
      unwrap(await supabase.from('goals').insert({
        type: g.type, owner_id: g.type === 'private' ? uid : null, couple_id: g.type === 'shared' ? g.coupleId : null,
        name: g.name, emoji: g.emoji, target: g.target, target_date: g.targetDate,
      }).select().single()) as Goal,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  });
}

export function useUpdateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: { id: string } & Partial<Pick<Goal, 'name' | 'emoji' | 'target' | 'target_date' | 'archived'>>) =>
      unwrap(await supabase.from('goals').update(patch).eq('id', id).select().single()) as Goal,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  });
}

export function useDeleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const rows = unwrap(await supabase.from('goals').delete().eq('id', id).select('id')) as { id: string }[];
      if (!rows.length) throw new Error('not_owner');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  });
}

export function useAddGoalEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (e: { goalId: string; amount: number; note?: string }) =>
      unwrap(await supabase.from('goal_entries').insert({ goal_id: e.goalId, amount: e.amount, note: e.note ?? '' }).select().single()) as GoalEntry,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  });
}

export function useDeleteGoalEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await supabase.from('goal_entries').delete().eq('id', id));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['goals'] }),
  });
}

// ───────────────────── Tagihan rutin ─────────────────────
export type NewBill = Pick<Bill, 'wallet_id' | 'name' | 'amount' | 'category_slug' | 'day_of_month' | 'next_due' | 'auto_record'>;

export function useCreateBill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (b: NewBill) => unwrap(await supabase.from('bills').insert(b).select().single()) as Bill,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bills'] }),
  });
}

export function useUpdateBill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: { id: string } & Partial<NewBill & { active: boolean }>) =>
      unwrap(await supabase.from('bills').update(patch).eq('id', id).select().single()) as Bill,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bills'] }),
  });
}

export function useDeleteBill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await supabase.from('bills').delete().eq('id', id));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bills'] }),
  });
}

export function usePayBill() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, amount }: { id: string; amount: number }) =>
      unwrap(await supabase.rpc('pay_bill', { p_bill: id, p_amount: amount })) as string,
    onSuccess: () => {
      invalidateMoney(qc);
      qc.invalidateQueries({ queryKey: ['bills'] });
    },
  });
}

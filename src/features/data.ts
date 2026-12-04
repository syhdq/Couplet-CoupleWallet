import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { useUserId } from '@/features/session';
import type { CoupleInfo, Profile, Transaction, TxKind, Wallet, WalletType } from '@/features/types';
import { startOfMonth, startOfNextMonth } from '@/lib/budget';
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
      const rows = unwrap(await supabase.from('wallets').select('*')) as Wallet[];
      return {
        all: rows,
        private: rows.find((w) => w.type === 'private') ?? null,
        shared: rows.find((w) => w.type === 'shared') ?? null,
      };
    },
  });
}

/** Semua transaksi (pribadi milikku + bersama) di bulan tertentu. RLS menyaring sisanya. */
export function useMonthTransactions(month: Date) {
  const uid = useUserId();
  return useQuery({
    queryKey: ['transactions', uid, monthKey(month)],
    enabled: !!uid,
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
      })
      .subscribe();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') qc.invalidateQueries();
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

export function useAddTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tx: NewTransaction) =>
      unwrap(await supabase.from('transactions').insert(tx).select().single()) as Transaction,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['transactions'] }),
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      unwrap(await supabase.from('transactions').delete().eq('id', id));
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['transactions'] }),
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

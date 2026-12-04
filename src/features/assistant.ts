import { useCouple, useBills, useGoals, useMonthTransactions, useWallets, spaceOf, walletLabel } from '@/features/data';
import { useUserId } from '@/features/session';
import type { WalletType } from '@/features/types';
import { computeSafeToSpend } from '@/lib/budget';
import { addMonths, isSameMonth, monthLabel } from '@/lib/dates';
import { buildAiContext, type ReportTx } from '@/lib/insights';
import { supabase } from '@/lib/supabase';

export type Scope = 'all' | WalletType;
export type AiAnswer = { answer: string; points: string[] };

export class AssistantError extends Error {
  constructor(public code: 'rate_limited' | 'ai_not_configured' | 'failed') {
    super(code);
  }
}

export const assistantErrorMessage = (e: unknown) => ({
  rate_limited: 'Batas AI hari ini sudah tercapai. Coba lagi besok, ya.',
  ai_not_configured: 'Asisten AI belum aktif: kunci Gemini belum dipasang, atau function ask-couplet belum di-deploy.',
  failed: 'Asisten belum bisa menjawab. Cek koneksi lalu coba lagi.',
}[e instanceof AssistantError ? e.code : 'failed']);

/** Panggil Edge Function ask-couplet. Konteks = ringkasan angka, bukan isi database. */
export async function askCouplet(body: { mode: 'summary' | 'question'; question?: string; context: unknown }): Promise<AiAnswer> {
  const result = await Promise.race([
    supabase.functions.invoke('ask-couplet', { body }),
    new Promise<null>((r) => setTimeout(() => r(null), 30000)),
  ]);
  if (!result) throw new AssistantError('failed');
  if (result.error) {
    const status = (result.error as { context?: { status?: number } }).context?.status;
    if (status === 429) throw new AssistantError('rate_limited');
    if (status === 503 || status === 404) throw new AssistantError('ai_not_configured');
    throw new AssistantError('failed');
  }
  const d = (result.data ?? {}) as Partial<AiAnswer>;
  if (!d.answer) throw new AssistantError('failed');
  return { answer: d.answer, points: Array.isArray(d.points) ? d.points : [] };
}

const SCOPE_LABEL: Record<Scope, string> = {
  all: 'Semua dompet yang bisa dilihat pengguna (bersama + pribadinya sendiri)',
  shared: 'Dompet bersama saja',
  private: 'Dompet pribadi pengguna saja',
};

/**
 * Bahan untuk AI: bulan `month` + 2 bulan sebelumnya, budget, tabungan, tagihan.
 * Semua berasal dari query yang sudah disaring RLS, jadi hanya data milik pengguna ini & dompet bersama.
 */
export function useAssistantContext(month: Date, scope: Scope) {
  const uid = useUserId();
  const wallets = useWallets();
  const couple = useCouple();
  const goals = useGoals();
  const bills = useBills();
  const m0 = useMonthTransactions(month);
  const m1 = useMonthTransactions(addMonths(month, -1));
  const m2 = useMonthTransactions(addMonths(month, -2));

  const ready = !!wallets.data && !!m0.data && !!m1.data && !!m2.data;
  const inScope = (walletId: string) => scope === 'all' || spaceOf(wallets.data, walletId) === scope;
  const pick = (txs?: ReportTx[]) => (txs ?? []).filter((t) => inScope(t.wallet_id));

  const build = () => {
    const now = new Date();
    // Untuk bulan yang sudah lewat, "hari ini" = hari terakhir bulan itu
    const today = isSameMonth(month, now) ? now : new Date(month.getFullYear(), month.getMonth() + 1, 0, 12);
    const names = new Map((couple.data?.members ?? []).map((p) => [p.id, p.id === uid ? 'Kamu' : p.display_name || 'Pasangan']));
    const monthTxs = pick(m0.data);
    const budgets = (['shared', 'private'] as const)
      .filter((t) => scope === 'all' || scope === t)
      .map((t) => {
        const w = t === 'shared' ? wallets.data?.shared : wallets.data?.private;
        const spent = computeSafeToSpend(w?.monthly_budget ?? 0, monthTxs.filter((x) => spaceOf(wallets.data, x.wallet_id) === t), today);
        return { name: walletLabel(t), budget: w?.monthly_budget ?? 0, spent: spent.spentThisMonth };
      });
    return buildAiContext({
      today,
      scopeLabel: SCOPE_LABEL[scope],
      months: [
        { label: monthLabel(month), txs: monthTxs },
        { label: monthLabel(addMonths(month, -1)), txs: pick(m1.data) },
        { label: monthLabel(addMonths(month, -2)), txs: pick(m2.data) },
      ],
      walletName: (id) => {
        const w = wallets.data?.byId.get(id);
        return !w ? 'Dompet' : w.is_main ? walletLabel(w.type) : w.name;
      },
      personName: (id) => names.get(id) ?? 'Pasangan',
      budgets,
      goals: (goals.data?.goals ?? []).filter((g) => scope === 'all' || g.type === scope)
        .map((g) => ({ name: g.name, target: g.target, saved: goals.data?.saved.get(g.id) ?? 0, targetDate: g.target_date })),
      bills: (bills.data ?? []).filter((b) => inScope(b.wallet_id))
        .map((b) => ({ name: b.name, amount: b.amount, nextDue: b.next_due, auto: b.auto_record })),
    });
  };

  return { ready, build };
}

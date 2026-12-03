import { supabase } from '@/lib/supabase';
import { isCategorySlug, type CategorySlug } from '@/parser/categories';
import type { ParsedInput, TxKind, WalletType } from '@/parser/parseQuickInput';

type AiResult = {
  amount: number | null;
  kind: TxKind;
  categorySlug: CategorySlug;
  note: string;
  walletHint: WalletType | null;
};

/** Panggil Edge Function parse-expense. Gagal/timeout → null (app tetap pakai parser lokal). */
export async function parseWithAi(text: string, timeoutMs = 9000): Promise<AiResult | null> {
  try {
    const result = await Promise.race([
      supabase.functions.invoke('parse-expense', { body: { text } }),
      new Promise<null>((r) => setTimeout(() => r(null), timeoutMs)),
    ]);
    if (!result || result.error || !result.data) return null;
    const d = result.data as Partial<AiResult>;
    return {
      amount: typeof d.amount === 'number' && d.amount > 0 ? d.amount : null,
      kind: d.kind === 'income' ? 'income' : 'expense',
      categorySlug: isCategorySlug(d.categorySlug) ? d.categorySlug : 'lainnya',
      note: typeof d.note === 'string' ? d.note : '',
      walletHint: d.walletHint === 'private' || d.walletHint === 'shared' ? d.walletHint : null,
    };
  } catch {
    return null;
  }
}

/** Gabungkan hasil lokal + AI: nominal lokal lebih dipercaya bila tegas; kategori AI dipakai bila lokal tak yakin. */
export function mergeParse(local: ParsedInput, ai: AiResult | null): ParsedInput {
  if (!ai) return local;
  const amount = local.amount !== null && !local.assumedThousands ? local.amount : ai.amount ?? local.amount;
  return {
    amount,
    kind: ai.kind,
    categorySlug: local.categorySlug !== 'lainnya' ? local.categorySlug : ai.categorySlug,
    note: ai.note || local.note,
    walletHint: local.walletHint ?? ai.walletHint,
    confidence: amount ? 'high' : 'low',
    assumedThousands: false,
  };
}

/** Bentuk minimum transaksi untuk chip "Catat lagi". */
export type RepeatSource = {
  id: string;
  amount: number;
  kind: 'expense' | 'income';
  category_slug: string;
  note: string;
  wallet_id: string;
  transfer_id?: string | null;
};

/**
 * Catatan terakhir yang bisa diulang dengan satu ketukan: urut terbaru dulu,
 * tanpa pindah saldo, tanpa duplikat (catatan + nominal + jenis yang sama dihitung sekali).
 */
export function recentRepeats<T extends RepeatSource>(rows: T[], max = 3): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const t of rows) {
    if (t.transfer_id || t.category_slug === 'transfer') continue;
    const key = `${t.kind}|${t.amount}|${t.note.trim().toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
    if (out.length >= max) break;
  }
  return out;
}

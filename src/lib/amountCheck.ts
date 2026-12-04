import { getCategory } from '../parser/categories';
import { formatRupiah } from './money';

type Past = { amount: number; kind: 'expense' | 'income'; category_slug: string };

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};

/** Di atas ini pengeluaran selalu dicek ulang, walau belum ada riwayat kategorinya. */
export const HUGE_EXPENSE = 20_000_000;

/**
 * Peringatan halus untuk salah ketik nol ("350000" yang maksudnya 35.000).
 * Pengeluaran ≥10× nominal biasa di kategori yang sama (minimal 3 catatan) dianggap janggal.
 * Pemasukan tidak dicek: gaji, bonus, dan THR memang besar dan jarang.
 */
export function amountWarning(amount: number | null, slug: string, kind: 'expense' | 'income', history: Past[]): string | null {
  if (!amount || kind !== 'expense') return null;
  const same = history.filter((t) => t.kind === 'expense' && t.category_slug === slug).map((t) => t.amount);
  if (same.length >= 3) {
    const typical = median(same);
    if (amount >= typical * 10 && amount - typical >= 100_000) {
      return `Biasanya ${getCategory(slug).name} sekitar ${formatRupiah(typical)}. Cek lagi jumlah nolnya.`;
    }
    return null;
  }
  return amount >= HUGE_EXPENSE ? 'Nominalnya besar sekali. Cek lagi jumlah nolnya.' : null;
}

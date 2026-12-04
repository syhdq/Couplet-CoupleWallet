import { getCategory } from '../parser/categories';
import { parseAmount } from '../parser/parseQuickInput';

type Searchable = { amount: number; note: string; category_slug: string; raw_input?: string | null };

/**
 * Pencocok pencarian transaksi. Tiap kata harus cocok:
 * kata nominal ("35rb", "goceng", "1,5jt") dicocokkan dengan jumlahnya, kata lain dengan
 * catatan, nama kategori, atau nama dompet tambahan.
 */
export function searchMatcher<T extends Searchable>(query: string, walletNameOf: (t: T) => string = () => '') {
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return () => true;
  return (t: T) => {
    const hay = `${t.note} ${t.raw_input ?? ''} ${getCategory(t.category_slug).name} ${walletNameOf(t)}`.toLowerCase();
    return tokens.every((tok) => {
      if (hay.includes(tok)) return true;
      const a = parseAmount(tok);
      if (!a) return false;
      return t.amount === a.amount || (/^\d+$/.test(tok) && String(t.amount).includes(tok));
    });
  };
}

/** "2026-12" → 1 Desember 2026 (lokal). Selain itu null. */
export function parseMonthParam(v: string | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})$/.exec(v ?? '');
  if (!m) return null;
  const month = Number(m[2]);
  return month >= 1 && month <= 12 ? new Date(Number(m[1]), month - 1, 1) : null;
}

export const monthParam = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

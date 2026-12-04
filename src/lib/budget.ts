export type MinimalTx = { amount: number; kind: 'expense' | 'income'; occurred_at: string; category_slug?: string };

/** Pengeluaran sungguhan (pindah saldo antar dompet tidak dihitung). */
export const isSpending = (t: MinimalTx) => t.kind === 'expense' && t.category_slug !== 'transfer';
/** Pemasukan sungguhan (saldo yang masuk dari dompet lain tidak dihitung). */
export const isEarning = (t: MinimalTx) => t.kind === 'income' && t.category_slug !== 'transfer';

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
export function startOfNextMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 1);
}
export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
export function daysInMonth(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
}
/** Sisa hari dalam bulan, termasuk hari ini (tanggal 31 Des → 1). */
export function daysLeftIncludingToday(d: Date): number {
  return daysInMonth(d) - d.getDate() + 1;
}

export function sumExpenses(txs: MinimalTx[], from?: Date, to?: Date): number {
  return txs.reduce((s, t) => {
    if (!isSpending(t)) return s;
    const at = new Date(t.occurred_at);
    if (from && at < from) return s;
    if (to && at >= to) return s;
    return s + t.amount;
  }, 0);
}

export type SafeToSpend = {
  hasBudget: boolean;
  budget: number;
  spentThisMonth: number;
  spentToday: number;
  /** Jatah per hari yang dikunci sejak awal hari ini (tidak berubah sepanjang hari). */
  dailyAllowance: number;
  /** Sisa jatah hari ini. Negatif = sudah lewat jatah. */
  remainingToday: number;
  remainingMonth: number;
  daysLeft: number;
  /** Tagihan rutin bulan ini yang belum dibayar: disisihkan dulu sebelum jatah harian dihitung. */
  reserved: number;
};

/** Tagihan aktif yang jatuh tempo sebelum bulan depan (termasuk yang terlambat) = belum dibayar bulan ini. */
export function billsDueThisMonth<T extends { next_due: string }>(bills: T[], now = new Date()): T[] {
  const next = startOfNextMonth(now);
  const limit = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-01`;
  return bills.filter((b) => b.next_due < limit);
}

export function unpaidBillsThisMonth(bills: { amount: number; next_due: string }[], now = new Date()): number {
  return billsDueThisMonth(bills, now).reduce((s, b) => s + b.amount, 0);
}

/**
 * Daily Safe-to-Spend:
 *   jatah harian = max(0, budget − pengeluaran sebelum hari ini − tagihan belum dibayar) ÷ sisa hari (termasuk hari ini)
 *   sisa hari ini = jatah harian − pengeluaran hari ini
 * Jatah dikunci di awal hari supaya angkanya tidak "bergerak" tiap kali mencatat.
 */
export function computeSafeToSpend(budget: number, monthTxs: MinimalTx[], now = new Date(), reserved = 0): SafeToSpend {
  const today = startOfDay(now);
  const spentBeforeToday = sumExpenses(monthTxs, startOfMonth(now), today);
  const spentToday = sumExpenses(monthTxs, today, new Date(today.getTime() + 86_400_000));
  const daysLeft = daysLeftIncludingToday(now);
  const dailyAllowance = budget > 0 ? Math.floor(Math.max(0, budget - spentBeforeToday - reserved) / daysLeft) : 0;
  return {
    hasBudget: budget > 0,
    budget,
    spentThisMonth: spentBeforeToday + spentToday,
    spentToday,
    dailyAllowance,
    remainingToday: dailyAllowance - spentToday,
    remainingMonth: budget - spentBeforeToday - spentToday,
    daysLeft,
    reserved,
  };
}

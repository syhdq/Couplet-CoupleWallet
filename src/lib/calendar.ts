import { isSpending, type MinimalTx } from './budget';

/** Kalender bulan: array minggu, tiap minggu 7 sel (Senin..Minggu), null = di luar bulan. */
export function monthGrid(month: Date): (number | null)[][] {
  const y = month.getFullYear();
  const m = month.getMonth();
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7; // Senin = 0
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Total pengeluaran per tanggal (1..31) menurut waktu lokal. */
export function dailyExpenseTotals(txs: MinimalTx[]): Map<number, number> {
  const out = new Map<number, number>();
  for (const t of txs) {
    if (!isSpending(t)) continue;
    const d = new Date(t.occurred_at).getDate();
    out.set(d, (out.get(d) ?? 0) + t.amount);
  }
  return out;
}

/** Tingkat warna 0..4 relatif terhadap hari terboros. */
export function intensity(value: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((value / max) * 4))) as 1 | 2 | 3 | 4;
}

export function topDays(totals: Map<number, number>, n = 3): [number, number][] {
  return [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}
